const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');

const ROOT = __dirname;
const PORT = Number(process.env.PORT || 5500);
const DB_PATH = process.env.PLAYER_DB
    ? path.resolve(process.env.PLAYER_DB)
    : path.join(ROOT, 'players.db');
const PASSWORD_ITERATIONS = 100000;
const PASSWORD_KEY_LENGTH = 32;

// Сервердің уақытша жады:
// matches - белсенді матчтар, roomCodes - бөлме коды арқылы іздеу,
// queue - автоматты қарсылас күткен ойыншылар, clients - SSE қосылымдары.
const matches = new Map();
const roomCodes = new Map();
let queue = [];
const clients = new Map();

// API жауаптарын бір форматта қайтарады.
// Cache-Control:no-store ойын күйі мен рейтинг браузерде ескі күйде қалмауы үшін қойылған.
function jsonResponse(res, status, payload){
    res.writeHead(status, {
        'Content-Type':'application/json; charset=utf-8',
        'Cache-Control':'no-store'
    });
    res.end(JSON.stringify(payload));
}

// Клиенттен келген JSON денесін оқиды және тым үлкен сұрауды тоқтатады.
function readBody(req){
    return new Promise((resolve, reject) => {
        let data = '';

        req.on('data', chunk => {
            data += chunk;
            if(data.length > 1_000_000){
                req.destroy();
                reject(new Error('REQUEST TOO LARGE'));
            }
        });

        req.on('end', () => {
            if(!data){
                resolve({});
                return;
            }

            try{
                resolve(JSON.parse(data));
            }catch(error){
                reject(new Error('BAD JSON'));
            }
        });
    });
}

// players.db файлын оқиды. Файл жоқ немесе бұзылған болса, бос база қайтарады.
function loadDb(){
    if(!fs.existsSync(DB_PATH)){
        return { players:{} };
    }

    try{
        const db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
        if(db && db.players && typeof db.players === 'object'){
            return db;
        }
    }catch(error){
        console.warn('players.db read failed:', error.message);
    }

    return { players:{} };
}

// Базаны алдымен уақытша файлға жазып, кейін rename жасайды.
// Бұл жазу кезінде процесс тоқтаса, негізгі players.db толық бұзылып кетпеуі үшін керек.
function saveDb(db){
    const tmp = `${DB_PATH}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf8');
    fs.renameSync(tmp, DB_PATH);
}

// Ойыншы атын UI және база үшін қауіпсіз қысқа форматқа келтіреді.
function sanitizeName(name){
    return String(name || 'PLAYER')
        .trim()
        .replace(/\s+/g, ' ')
        .slice(0, 14) || 'PLAYER';
}

// Клиент жіберген playerId ішінен тек қауіпсіз таңбаларды қалдырады.
function sanitizeId(id){
    return String(id || '')
        .replace(/[^\w-]/g, '')
        .slice(0, 24);
}

// Аккаунт атын салыстыру үшін бірдей регистрге түсіреді.
function normalizeAccountName(name){
    return sanitizeName(name).toLocaleLowerCase('ru-RU');
}

// Құпиясөз ұзындығын шектейді, себебі ол hash есептеуінде қолданылады.
function sanitizePassword(password){
    return String(password || '').slice(0, 80);
}

// Құпиясөз ашық сақталмайды: salt + PBKDF2 арқылы хэш жасалады.
function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')){
    const hash = crypto.pbkdf2Sync(
        sanitizePassword(password),
        salt,
        PASSWORD_ITERATIONS,
        PASSWORD_KEY_LENGTH,
        'sha256'
    ).toString('hex');

    return { salt, hash };
}

// timingSafeEqual арқылы hash салыстырады, бұл уақыт бойынша парольді болжауды қиындатады.
function isSameHash(left, right){
    const a = Buffer.from(String(left || ''), 'hex');
    const b = Buffer.from(String(right || ''), 'hex');

    return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// Кіру кезінде енгізілген құпиясөзді сақталған salt/hash жұбымен тексереді.
function verifyPassword(password, player){
    if(!player || !player.passwordSalt || !player.passwordHash){
        return false;
    }

    const { hash } = hashPassword(password, player.passwordSalt);
    return isSameHash(hash, player.passwordHash);
}

// Тіркелген аккаунтты аты бойынша табады.
// accountName болмаса, ескі player.name мәнімен де салыстырады.
function findAccount(db, accountName){
    const normalized = normalizeAccountName(accountName);

    return Object.values(db.players).find(player => (
        player &&
        player.passwordHash &&
        normalizeAccountName(player.accountName || player.name) === normalized
    ));
}

// Ойыншы және матч үшін қысқа, оқуға ыңғайлы id жасайды.
function makeId(prefix, size = 8){
    return `${prefix}-${crypto.randomBytes(size).toString('hex').slice(0, size).toUpperCase()}`;
}

// players.db ішінде қайталанбайтын жаңа player id таңдайды.
function createPlayerId(db){
    let id = makeId('P', 8);
    while(db.players[id]){
        id = makeId('P', 8);
    }
    return id;
}

// Рейтинг ұпайын рангқа айналдырады.
// next мәні UI-да келесі рангқа қанша қалғанын көрсетуге қолданылады.
function getRank(rating){
    if(rating < 100){
        return { key:'none', name:'NO RANK', min:0, next:100 };
    }

    if(rating < 200){
        return { key:'bronze', name:'BRONZE', min:100, next:200 };
    }

    if(rating < 300){
        return { key:'silver', name:'SILVER', min:200, next:300 };
    }

    if(rating < 400){
        return { key:'gold', name:'GOLD', min:300, next:400 };
    }

    if(rating < 500){
        return { key:'platinum', name:'PLATINUM', min:400, next:500 };
    }

    return { key:'diamond', name:'DIAMOND', min:500, next:null };
}

// Ранг жоғарылаған сайын жеңіліс айыппұлы да өседі.
function getLossPenaltyByRank(rank){
    const penalties = {
        none:0,
        bronze:2,
        silver:4,
        gold:6,
        platinum:8,
        diamond:10
    };

    return penalties[rank.key] || 0;
}

// Қатарынан жеңіске шағын бонус береді, бірақ максимум 5 ұпаймен шектеледі.
function getWinStreakBonus(streak){
    return Math.min(Math.max((Number(streak) || 0) - 1, 0), 5);
}

// Клиентке жіберуге болатын ойыншы дерегін дайындайды.
// Құпиясөз hash/salt сияқты ішкі өрістер ешқашан сыртқа шықпайды.
function publicPlayer(player){
    if(!player){
        return null;
    }

    const db = loadDb();
    const saved = db.players[player.id] || player;

    return {
        id:saved.id || player.id,
        name:saved.name || player.name || 'PLAYER',
        rating:Number(saved.rating) || 0,
        rank:getRank(Number(saved.rating) || 0),
        wins:Number(saved.wins) || 0,
        losses:Number(saved.losses) || 0,
        winStreak:Number(saved.winStreak) || 0,
        bestWinStreak:Number(saved.bestWinStreak) || 0,
        isRegistered:Boolean(saved.passwordHash)
    };
}

// Ойыншы бар болса жаңартады, жоқ болса жаңа уақытша профиль жасайды.
// Тіркелген аккаунттың аты клиент input арқылы кездейсоқ өзгермеуі үшін бөлек қорғалған.
function ensurePlayer(rawId, rawName){
    const db = loadDb();
    let id = sanitizeId(rawId);
    const name = sanitizeName(rawName);
    const now = new Date().toISOString();

    if(!id){
        id = createPlayerId(db);
    }

    if(!db.players[id]){
        db.players[id] = {
            id,
            name,
            rating:0,
            wins:0,
            losses:0,
            winStreak:0,
            bestWinStreak:0,
            createdAt:now,
            updatedAt:now
        };
    }else{
        if(!db.players[id].passwordHash){
            db.players[id].name = name;
        }

        db.players[id].updatedAt = now;
    }

    saveDb(db);
    return publicPlayer(db.players[id]);
}

// Базадан public форматтағы ойыншыны алады.
function getPlayerFromDb(id){
    const db = loadDb();
    return publicPlayer(db.players[sanitizeId(id)]);
}

// Қонақ профильді толық аккаунтқа айналдырады немесе жаңа аккаунт жасайды.
// Рейтинг пен статистика тіркелген ойыншы үшін ғана leaderboard ішінде көрінеді.
function createRegisteredPlayer(rawName, rawPassword, rawId){
    const db = loadDb();
    const name = sanitizeName(rawName);
    const password = sanitizePassword(rawPassword);
    const oldId = sanitizeId(rawId);
    const oldPlayer = oldId ? db.players[oldId] : null;
    const now = new Date().toISOString();

    if(name.length < 2){
        return { error:'НИК СЛИШКОМ КОРОТКИЙ' };
    }

    if(password.length < 3){
        return { error:'ПАРОЛЬ МИНИМУМ 3 СИМВОЛА' };
    }

    if(findAccount(db, name)){
        return { error:'НИК УЖЕ ЗАНЯТ' };
    }

    if(oldPlayer && oldPlayer.passwordHash){
        return { error:'ЭТОТ ПРОФИЛЬ УЖЕ ЗАРЕГИСТРИРОВАН' };
    }

    const id = oldPlayer ? oldPlayer.id : createPlayerId(db);
    const passwordData = hashPassword(password);

    db.players[id] = {
        ...oldPlayer,
        id,
        name,
        accountName:normalizeAccountName(name),
        passwordSalt:passwordData.salt,
        passwordHash:passwordData.hash,
        rating:0,
        wins:0,
        losses:0,
        winStreak:0,
        bestWinStreak:0,
        createdAt:oldPlayer && oldPlayer.createdAt ? oldPlayer.createdAt : now,
        updatedAt:now
    };

    saveDb(db);
    return { player:publicPlayer(db.players[id]) };
}

// Тіркелген аккаунтқа кіру.
// Қате болса нақты пароль/hash дерегін ашпайтын жалпы хабар қайтарады.
function loginRegisteredPlayer(rawName, rawPassword){
    const db = loadDb();
    const player = findAccount(db, rawName);

    if(!player || !verifyPassword(rawPassword, player)){
        return { error:'НЕВЕРНЫЙ НИК ИЛИ ПАРОЛЬ' };
    }

    player.updatedAt = new Date().toISOString();
    saveDb(db);
    return { player:publicPlayer(player) };
}

// Лидерборд тек тіркелген аккаунттардан құралады.
// Сұрыптау: рейтинг, жеңіс саны, ең жақсы серия, соңында ат бойынша.
function getLeaderboard(limit = 10){
    const db = loadDb();

    return Object.values(db.players)
        .filter(player => player && player.passwordHash)
        .map(player => publicPlayer(player))
        .sort((a, b) => (
            b.rating - a.rating ||
            b.wins - a.wins ||
            b.bestWinStreak - a.bestWinStreak ||
            a.name.localeCompare(b.name)
        ))
        .slice(0, limit);
}

// Достық ойынға 6 таңбалы бөлме коды жасайды.
function makeRoomCode(){
    let code = String(crypto.randomInt(100000, 1000000));
    while(roomCodes.has(code)){
        code = String(crypto.randomInt(100000, 1000000));
    }
    return code;
}

// Бір партияға керек таза ойын күйі.
// board ішінде 18 отау бар: 0..8 бірінші жақ, 9..17 екінші жақ.
function newGameState(){
    return {
        board:Array(18).fill(9),
        kazans:[0, 0],
        tuzdyks:[null, null],
        turn:0,
        gameOver:false,
        winner:null,
        lastMove:null,
        moveNumber:0,
        finishedAt:null,
        ratingResult:null
    };
}

// Жаңа матчтың бастапқы күйін жасайды: 18 отау, екі қазан және бос тұздықтар.
function createMatch(mode, players, code){
    const game = newGameState();

    return {
        id:makeId(mode === 'rated' ? 'R' : 'M', 10),
        mode,
        code:code || null,
        status:players[1] ? 'playing' : 'waiting',
        players:[
            players[0] || null,
            players[1] || null
        ],
        createdAt:new Date().toISOString(),
        ratingApplied:false,
        ...game
    };
}

// Матчты клиентке жіберер алдында массивтерді көшіріп береді.
// Клиент кездейсоқ сервердегі нақты объектіні өзгерте алмайды.
function publicMatch(match){
    return {
        id:match.id,
        mode:match.mode,
        code:match.code,
        status:match.status,
        players:match.players.map(player => publicPlayer(player)),
        board:[...match.board],
        kazans:[...match.kazans],
        tuzdyks:[...match.tuzdyks],
        turn:match.turn,
        gameOver:match.gameOver,
        winner:match.winner,
        lastMove:match.lastMove,
        moveNumber:match.moveNumber,
        createdAt:match.createdAt,
        finishedAt:match.finishedAt,
        ratingResult:match.ratingResult
    };
}

// Бір ойыншының барлық ашық SSE қосылымдарына оқиға жібереді.
// Бір аккаунт бірнеше вкладкада ашылуы мүмкін, сондықтан Set қолданылады.
function sendEvent(playerId, event, payload){
    const set = clients.get(playerId);
    if(!set){
        return;
    }

    for(const res of set){
        res.write(`event: ${event}\n`);
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
    }
}

// Матч күйі өзгерген сайын екі ойыншыға SSE арқылы жаңарту жібереді.
function broadcastMatch(match, event = 'state'){
    const payload = { match:publicMatch(match) };

    match.players.forEach(player => {
        if(player){
            sendEvent(player.id, event, payload);
        }
    });
}

// Ойыншыны автоматты матч кезегінен алып тастайды.
function removeFromQueue(playerId){
    queue = queue.filter(entry => entry.playerId !== playerId);
}

// Ескі queue жазбаларын тазалайды, әйтпесе жабылған вкладкалар кезекте қалып қоюы мүмкін.
function pruneQueue(){
    const cutoff = Date.now() - 5 * 60 * 1000;
    queue = queue.filter(entry => entry.at > cutoff);
}

// Матч ішінде playerId қай жақта тұрғанын анықтайды: 0 немесе 1.
function findPlayerSide(match, playerId){
    return match.players.findIndex(player => player && player.id === playerId);
}

// Екі ойыншы болғандықтан қарсы жақты қарапайым ауыстыру жеткілікті.
function getOpponent(side){
    return side === 1 ? 0 : 1;
}

// Отау көрсетілген жаққа тиесілі ме, соны анықтайды.
function isOwnHole(index, side){
    return side === 0
        ? index >= 0 && index <= 8
        : index >= 9 && index <= 17;
}

// Тас алу және тұздық ашу тек қарсы жақта болуы мүмкін.
function isOpponentHole(index, side){
    return !isOwnHole(index, side);
}

// Отаудың 1..9 ішкі нөмірін 0..8 түрінде қайтарады.
function getOtauNumber(index){
    return index % 9;
}

// №9 отаудан тұздық ашуға болмайды.
function isNinthHole(index){
    return getOtauNumber(index) === 8;
}

// Отау тұздық болса, оның иесін қайтарады.
function getTuzdykOwner(match, index){
    if(match.tuzdyks[0] === index){
        return 0;
    }

    if(match.tuzdyks[1] === index){
        return 1;
    }

    return null;
}

function isTuzdyk(match, index){
    return getTuzdykOwner(match, index) !== null;
}

// Тұздық ашу ережелерін сервер жағында тексереді.
// Клиент тек UI үшін тексереді, соңғы шешім әрқашан осында.
function canCreateTuzdyk(match, index, side){
    if(!isOpponentHole(index, side)){
        return false;
    }

    if(match.tuzdyks[side] !== null){
        return false;
    }

    if(isNinthHole(index)){
        return false;
    }

    const opponent = getOpponent(side);
    if(match.tuzdyks[opponent] !== null && getOtauNumber(match.tuzdyks[opponent]) === getOtauNumber(index)){
        return false;
    }

    return match.board[index] === 3;
}

// Сервердегі негізгі жүріс алгоритмі.
// Клиент анимация көрсеткенімен, ресми board/kazans/tuzdyks осы жерде өзгереді.
function executeMove(match, index, side){
    let stones = match.board[index];

    match.board[index] = stones === 1 ? 0 : 1;
    let current = index;
    const toMove = stones === 1 ? 1 : stones - 1;

    for(let i = 0; i < toMove; i++){
        current = (current + 1) % 18;

        const tuzdykOwner = getTuzdykOwner(match, current);
        if(tuzdykOwner !== null){
            match.kazans[tuzdykOwner]++;
        }else{
            match.board[current]++;
        }
    }

    let captured = 0;
    let createdTuzdyk = false;

    if(!isTuzdyk(match, current)){
        if(canCreateTuzdyk(match, current, side)){
            createdTuzdyk = true;
            captured = match.board[current];
            match.tuzdyks[side] = current;
            match.kazans[side] += captured;
            match.board[current] = 0;
        }else if(isOpponentHole(current, side) && match.board[current] % 2 === 0){
            captured = match.board[current];
            match.kazans[side] += captured;
            match.board[current] = 0;
        }
    }

    match.moveNumber++;
    match.lastMove = {
        seq:match.moveNumber,
        player:side,
        source:index,
        target:current,
        captured,
        createdTuzdyk
    };
}

// Партия аяқталды ма, соны тексереді.
// 82 тас жинау немесе бір жақта жүріс қалмауы ойынның аяқталуына әкеледі.
function checkGameEnd(match){
    if(match.kazans[0] >= 82 || match.kazans[1] >= 82){
        return 'score';
    }

    const sideZeroHas = match.board.slice(0, 9).some(value => value > 0);
    const sideOneHas = match.board.slice(9, 18).some(value => value > 0);

    if(!sideZeroHas || !sideOneHas){
        for(let i = 0; i < 9; i++){
            match.kazans[0] += match.board[i];
            match.board[i] = 0;
        }

        for(let i = 9; i < 18; i++){
            match.kazans[1] += match.board[i];
            match.board[i] = 0;
        }

        return 'empty-side';
    }

    return null;
}

// Қазандағы тастарға қарап жеңімпазды анықтайды.
// Тастар тең болса, null - тең ойын.
function resolveWinner(match){
    if(match.kazans[0] === match.kazans[1]){
        return null;
    }

    return match.kazans[0] > match.kazans[1] ? 0 : 1;
}

// Ойын аяқталғанда жеңімпазды бекітіп, рейтингті және ойыншы статистикасын жаңартады.
function finishMatch(match, reason, forcedWinner = undefined){
    match.gameOver = true;
    match.status = 'finished';
    match.finishedAt = new Date().toISOString();
    match.winner = forcedWinner === undefined ? resolveWinner(match) : forcedWinner;

    if(match.mode === 'rated'){
        applyRating(match, reason);
    }
}

// Рейтингтік матчта ұпайды жеңіс/жеңіліс және серия бонусына қарай есептейді.
function applyRating(match, reason){
    if(match.ratingApplied || match.winner === null){
        return;
    }

    const winnerSide = match.winner;
    const loserSide = getOpponent(winnerSide);
    const winner = match.players[winnerSide];
    const loser = match.players[loserSide];

    if(!winner || !loser){
        return;
    }

    const db = loadDb();
    const winnerRecord = db.players[winner.id];
    const loserRecord = db.players[loser.id];

    if(!winnerRecord || !loserRecord){
        return;
    }

    winnerRecord.rating = Number(winnerRecord.rating) || 0;
    winnerRecord.wins = Number(winnerRecord.wins) || 0;
    winnerRecord.losses = Number(winnerRecord.losses) || 0;
    loserRecord.rating = Number(loserRecord.rating) || 0;
    loserRecord.wins = Number(loserRecord.wins) || 0;
    loserRecord.losses = Number(loserRecord.losses) || 0;

    const loserRankBefore = getRank(Number(loserRecord.rating) || 0);
    const lossPenalty = getLossPenaltyByRank(loserRankBefore);
    const winnerStreak = (Number(winnerRecord.winStreak) || 0) + 1;
    const winBonus = getWinStreakBonus(winnerStreak);
    const winnerGain = 10 + winBonus;

    winnerRecord.rating += winnerGain;
    winnerRecord.wins += 1;
    winnerRecord.winStreak = winnerStreak;
    winnerRecord.bestWinStreak = Math.max(Number(winnerRecord.bestWinStreak) || 0, winnerStreak);
    winnerRecord.updatedAt = new Date().toISOString();

    loserRecord.rating = Math.max(0, loserRecord.rating - lossPenalty);
    loserRecord.losses += 1;
    loserRecord.winStreak = 0;
    loserRecord.bestWinStreak = Number(loserRecord.bestWinStreak) || 0;
    loserRecord.updatedAt = new Date().toISOString();

    match.ratingApplied = true;
    match.ratingResult = {
        reason,
        winnerSide,
        winnerGain,
        winBonus,
        winnerStreak,
        loserSide,
        lossPenalty,
        loserRankBefore,
        players:[
            {
                id:winnerRecord.id,
                name:winnerRecord.name,
                rating:winnerRecord.rating,
                rank:getRank(winnerRecord.rating),
                wins:winnerRecord.wins,
                losses:winnerRecord.losses,
                winStreak:winnerRecord.winStreak,
                bestWinStreak:winnerRecord.bestWinStreak
            },
            {
                id:loserRecord.id,
                name:loserRecord.name,
                rating:loserRecord.rating,
                rank:getRank(loserRecord.rating),
                wins:loserRecord.wins,
                losses:loserRecord.losses,
                winStreak:loserRecord.winStreak,
                bestWinStreak:loserRecord.bestWinStreak
            }
        ]
    };

    saveDb(db);
}

// Rematch кезінде сол match объектісін сақтап, ішкі ойын күйін жаңадан бастайды.
function resetMatch(match){
    const game = newGameState();
    match.status = 'playing';
    match.ratingApplied = false;
    Object.assign(match, game);
}

// Жүрісті орындамас бұрын барлық серверлік қауіпсіздік шартын тексереді.
// Бұл клиент бұзылған немесе қолмен API шақырылған жағдайда да ережені сақтайды.
function validateMove(match, playerId, index){
    const side = findPlayerSide(match, playerId);

    if(side === -1){
        return { error:'NOT YOUR MATCH' };
    }

    if(match.status !== 'playing' || match.gameOver){
        return { error:'MATCH IS NOT ACTIVE' };
    }

    if(side !== match.turn){
        return { error:'NOT YOUR TURN' };
    }

    if(!Number.isInteger(index) || index < 0 || index > 17){
        return { error:'BAD HOLE' };
    }

    if(!isOwnHole(index, side)){
        return { error:'NOT YOUR HOLE' };
    }

    if(match.board[index] <= 0){
        return { error:'EMPTY HOLE' };
    }

    return { side };
}

// Барлық /api/* сұраулары осы жерде өңделеді.
// Әр endpoint қысқа болып қалуы үшін ойын/рейтинг логикасы жоғарыдағы helper функцияларға бөлінген.
async function handleApi(req, res, url){
    const body = await readBody(req);

    if(url.pathname === '/api/register'){
        const result = createRegisteredPlayer(body.name, body.password, body.playerId);

        if(result.error){
            jsonResponse(res, 400, { ok:false, error:result.error });
            return;
        }

        jsonResponse(res, 200, {
            ok:true,
            player:result.player
        });
        return;
    }

    if(url.pathname === '/api/login'){
        const result = loginRegisteredPlayer(body.name, body.password);

        if(result.error){
            jsonResponse(res, 401, { ok:false, error:result.error });
            return;
        }

        jsonResponse(res, 200, {
            ok:true,
            player:result.player
        });
        return;
    }

    if(url.pathname === '/api/player'){
        const player = ensurePlayer(body.playerId, body.name);
        jsonResponse(res, 200, { ok:true, player });
        return;
    }

    if(url.pathname === '/api/leaderboard'){
        const limit = Math.min(Math.max(Number(body.limit) || 10, 1), 50);
        jsonResponse(res, 200, {
            ok:true,
            leaderboard:getLeaderboard(limit)
        });
        return;
    }

    if(url.pathname === '/api/queue'){
        const player = ensurePlayer(body.playerId, body.name);

        if(!player.isRegistered){
            jsonResponse(res, 401, { ok:false, error:'ВОЙДИТЕ В АККАУНТ' });
            return;
        }

        pruneQueue();
        removeFromQueue(player.id);

        const opponentEntry = queue.find(entry => entry.playerId !== player.id);
        if(opponentEntry){
            removeFromQueue(opponentEntry.playerId);

            const opponent = getPlayerFromDb(opponentEntry.playerId) || ensurePlayer(opponentEntry.playerId, opponentEntry.name);
            const match = createMatch('rated', [opponent, player]);

            matches.set(match.id, match);
            sendEvent(opponent.id, 'matched', {
                side:0,
                match:publicMatch(match)
            });

            broadcastMatch(match);
            jsonResponse(res, 200, {
                ok:true,
                status:'matched',
                side:1,
                match:publicMatch(match)
            });
            return;
        }

        queue.push({
            playerId:player.id,
            name:player.name,
            at:Date.now()
        });

        jsonResponse(res, 200, {
            ok:true,
            status:'queued',
            player
        });
        return;
    }

    if(url.pathname === '/api/queue/cancel'){
        removeFromQueue(sanitizeId(body.playerId));
        jsonResponse(res, 200, { ok:true });
        return;
    }

    if(url.pathname === '/api/room/create'){
        const player = ensurePlayer(body.playerId, body.name);

        if(!player.isRegistered){
            jsonResponse(res, 401, { ok:false, error:'ВОЙДИТЕ В АККАУНТ' });
            return;
        }

        const code = makeRoomCode();
        const match = createMatch('casual', [player, null], code);

        removeFromQueue(player.id);
        matches.set(match.id, match);
        roomCodes.set(code, match.id);

        jsonResponse(res, 200, {
            ok:true,
            side:0,
            match:publicMatch(match)
        });
        return;
    }

    if(url.pathname === '/api/room/join'){
        const player = ensurePlayer(body.playerId, body.name);

        if(!player.isRegistered){
            jsonResponse(res, 401, { ok:false, error:'ВОЙДИТЕ В АККАУНТ' });
            return;
        }

        const code = String(body.code || '').replace(/\D/g, '').slice(0, 6);
        const matchId = roomCodes.get(code);
        const match = matches.get(matchId);

        if(!match || match.status !== 'waiting'){
            jsonResponse(res, 404, { ok:false, error:'ROOM NOT FOUND' });
            return;
        }

        if(match.players[0] && match.players[0].id === player.id){
            jsonResponse(res, 400, { ok:false, error:'THIS IS YOUR ROOM' });
            return;
        }

        match.players[1] = player;
        match.status = 'playing';
        removeFromQueue(player.id);

        sendEvent(match.players[0].id, 'matched', {
            side:0,
            match:publicMatch(match)
        });

        broadcastMatch(match);
        jsonResponse(res, 200, {
            ok:true,
            side:1,
            match:publicMatch(match)
        });
        return;
    }

    if(url.pathname === '/api/move'){
        const match = matches.get(String(body.matchId || ''));
        if(!match){
            jsonResponse(res, 404, { ok:false, error:'MATCH NOT FOUND' });
            return;
        }

        const playerId = sanitizeId(body.playerId);
        const index = Number(body.index);
        const validation = validateMove(match, playerId, index);

        if(validation.error){
            jsonResponse(res, 400, { ok:false, error:validation.error });
            return;
        }

        executeMove(match, index, validation.side);
        const endReason = checkGameEnd(match);

        if(endReason){
            finishMatch(match, endReason);
        }else{
            match.turn = getOpponent(validation.side);
        }

        broadcastMatch(match);
        jsonResponse(res, 200, {
            ok:true,
            match:publicMatch(match)
        });
        return;
    }

    if(url.pathname === '/api/rematch'){
        const match = matches.get(String(body.matchId || ''));
        const playerId = sanitizeId(body.playerId);

        if(!match){
            jsonResponse(res, 404, { ok:false, error:'MATCH NOT FOUND' });
            return;
        }

        if(match.mode !== 'casual'){
            jsonResponse(res, 400, { ok:false, error:'RATING MATCH NEEDS AUTO' });
            return;
        }

        if(findPlayerSide(match, playerId) === -1 || !match.players[0] || !match.players[1]){
            jsonResponse(res, 400, { ok:false, error:'BAD REMATCH' });
            return;
        }

        resetMatch(match);
        broadcastMatch(match);
        jsonResponse(res, 200, {
            ok:true,
            match:publicMatch(match)
        });
        return;
    }

    if(url.pathname === '/api/leave'){
        const playerId = sanitizeId(body.playerId);
        removeFromQueue(playerId);

        const match = matches.get(String(body.matchId || ''));
        if(match){
            const side = findPlayerSide(match, playerId);
            if(side !== -1 && !match.gameOver){
                if(match.status === 'waiting'){
                    match.status = 'finished';
                    match.gameOver = true;
                    if(match.code){
                        roomCodes.delete(match.code);
                    }
                }else{
                    finishMatch(match, 'leave', getOpponent(side));
                }

                broadcastMatch(match);
            }
        }

        jsonResponse(res, 200, { ok:true });
        return;
    }

    jsonResponse(res, 404, { ok:false, error:'API NOT FOUND' });
}

// Онлайн ойындағы live-жаңартулар үшін Server-Sent Events арнасын ашады.
// Бұл байланыс WebSocket емес: сервер мәтіндік event/data блоктарын бір бағытта жібереді.
function handleEvents(req, res, url){
    const playerId = sanitizeId(url.searchParams.get('playerId'));
    if(!playerId){
        res.writeHead(400);
        res.end('missing playerId');
        return;
    }

    res.writeHead(200, {
        'Content-Type':'text/event-stream; charset=utf-8',
        'Cache-Control':'no-store',
        Connection:'keep-alive'
    });

    res.write('event: hello\n');
    res.write('data: {"ok":true}\n\n');

    if(!clients.has(playerId)){
        clients.set(playerId, new Set());
    }

    clients.get(playerId).add(res);

    req.on('close', () => {
        const set = clients.get(playerId);
        if(set){
            set.delete(res);
            if(set.size === 0){
                clients.delete(playerId);
            }
        }
    });
}

// HTML/CSS/JS файлдарын береді.
// Рұқсат етілген кеңейтімдер whitelist арқылы шектелген, сондықтан сервер кездейсоқ файлдарды таратпайды.
function serveStatic(req, res, url){
    let pathname = decodeURIComponent(url.pathname);
    if(pathname === '/'){
        pathname = '/index.html';
    }

    const safePath = pathname.replace(/^\/+/, '');
    const requested = path.resolve(ROOT, safePath);
    const relative = path.relative(ROOT, requested);

    if(relative.startsWith('..') || path.isAbsolute(relative)){
        res.writeHead(403);
        res.end('Forbidden');
        return;
    }

    const ext = path.extname(requested).toLowerCase();
    const allowed = new Set(['.html', '.css', '.js', '.png', '.jpg', '.jpeg', '.gif', '.svg', '.ico', '.webp']);

    if(!allowed.has(ext)){
        res.writeHead(403);
        res.end('Forbidden');
        return;
    }

    if(!fs.existsSync(requested) || !fs.statSync(requested).isFile()){
        res.writeHead(404);
        res.end('Not found');
        return;
    }

    const types = {
        '.html':'text/html; charset=utf-8',
        '.css':'text/css; charset=utf-8',
        '.js':'text/javascript; charset=utf-8',
        '.png':'image/png',
        '.jpg':'image/jpeg',
        '.jpeg':'image/jpeg',
        '.gif':'image/gif',
        '.svg':'image/svg+xml',
        '.ico':'image/x-icon',
        '.webp':'image/webp'
    };

    res.writeHead(200, {
        'Content-Type':types[ext] || 'application/octet-stream',
        'Cache-Control':'no-store'
    });
    fs.createReadStream(requested).pipe(res);
}

// HTTP сұрауын API, SSE немесе static файл ретінде бағыттайтын негізгі router.
async function handleRequest(req, res){
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

    try{
        if(req.method === 'GET' && url.pathname === '/events'){
            handleEvents(req, res, url);
            return;
        }

        if(url.pathname.startsWith('/api/')){
            if(req.method !== 'POST'){
                jsonResponse(res, 405, { ok:false, error:'POST ONLY' });
                return;
            }

            await handleApi(req, res, url);
            return;
        }

        if(req.method !== 'GET'){
            res.writeHead(405);
            res.end('Method not allowed');
            return;
        }

        serveStatic(req, res, url);
    }catch(error){
        console.error(error);
        if(url.pathname.startsWith('/api/')){
            jsonResponse(res, 500, { ok:false, error:error.message || 'SERVER ERROR' });
        }else{
            res.writeHead(500);
            res.end('Server error');
        }
    }
}

const server = http.createServer(handleRequest);

// SSE қосылымдары ұзақ ашық тұрады; ping прокси/браузер байланысын тірі ұстайды.
setInterval(() => {
    for(const set of clients.values()){
        for(const res of set){
            res.write(': ping\n\n');
        }
    }
}, 25000).unref();

// Сервер іске қосылғанда консольге ашуға болатын жергілікті адрестерді шығарады.
function getLocalUrls(){
    const urls = [`http://localhost:${PORT}`];
    const nets = os.networkInterfaces();

    Object.values(nets).flat().forEach(net => {
        if(net && net.family === 'IPv4' && !net.internal){
            urls.push(`http://${net.address}:${PORT}`);
        }
    });

    return urls;
}

if(require.main === module){
    server.listen(PORT, '0.0.0.0', () => {
        console.log('PixelQuest server started');
        getLocalUrls().forEach(url => console.log(`  ${url}`));
        console.log(`Database: ${DB_PATH}`);
    });
}

module.exports = {
    server,
    getRank,
    publicMatch,
    matches,
    roomCodes
};
