(function(){
    const STORAGE_KEY = 'pixelquest_lang_v1';
    const DEFAULT_LANG = 'kk';
    const SUPPORTED = ['kk', 'ru', 'en'];

    // Оқыту сабақтарының ойын күйі тілге тәуелді емес.
    // Мұнда тек тақта, қазан, тұздық және дұрыс жауап сияқты логикалық деректер сақталады.
    const tutorialBase = [
        {
            board:[0,0,0,4,0,0,0,0,0, 0,0,0,0,0,0,0,0,0],
            kazans:[0,0],
            tuzdyks:[null,null],
            correct:[3],
            target:6,
            type:'exact',
            expectedBoard:[0,0,0,1,1,1,1,0,0, 0,0,0,0,0,0,0,0,0]
        },
        {
            board:[0,0,0,0,0,0,0,1,0, 0,0,0,0,0,0,0,0,0],
            kazans:[0,0],
            tuzdyks:[null,null],
            correct:[7],
            target:8,
            type:'exact',
            expectedBoard:[0,0,0,0,0,0,0,0,1, 0,0,0,0,0,0,0,0,0]
        },
        {
            board:[0,0,0,0,0,0,4,0,0, 1,0,0,0,0,0,0,0,0],
            kazans:[0,0],
            tuzdyks:[null,null],
            correct:[6],
            target:9,
            type:'capture',
            expectedCapture:2
        },
        {
            board:[0,0,0,0,0,0,4,0,0, 2,0,0,0,0,0,0,0,0],
            kazans:[0,0],
            tuzdyks:[null,null],
            correct:[6],
            target:9,
            type:'tuzdyk',
            expectedTuzdyk:9
        },
        {
            board:[0,0,0,0,0,0,0,0,5, 0,0,0,0,0,0,0,0,0],
            kazans:[10,0],
            tuzdyks:[11,null],
            correct:[8],
            target:11,
            type:'autoTuzdyk',
            expectedKazan:11
        },
        {
            board:[0,0,0,0,0,0,0,0,5, 0,0,0,2,0,0,0,0,0],
            kazans:[0,0],
            tuzdyks:[null,3],
            correct:[8],
            target:12,
            type:'noTuzdyk',
            expectedPit:12,
            expectedCount:3
        },
        {
            board:[2,1,0,0,0,0,0,0,0, 0,0,0,0,0,0,4,0,0],
            kazans:[0,0],
            tuzdyks:[null,null],
            correct:[0],
            target:1,
            type:'defense'
        },
        {
            board:[0,0,0,0,0,0,4,0,0, 1,0,0,0,0,0,0,0,0],
            kazans:[80,78],
            tuzdyks:[null,null],
            correct:[6],
            target:9,
            type:'endgame',
            expectedKazan:82
        }
    ];

    // Сабақ мәтіндері бөлек сақталады, сондықтан бір логикалық тапсырма үш тілде көрсетіледі.
    const lessonCopy = {
        kk:[
            {
                tab:'ЖҮРІС',
                title:'1. Қарапайым жүріс',
                text:'<p>Таңдалған отауда бірден көп тас болса, бір тас орнында қалады, қалғандары келесі отауларға таратылады.</p><ul><li>Төменгі қатардағы 4-отауды бас.</li><li>Онда 4 тас бар.</li><li>Бір тас қалады, қалған үшеуі ары қарай жүреді.</li></ul>',
                task:'Тапсырма: қарапайым жүріс жасап, тастардың қалай таралатынын бақыла.',
                hints:['Төменгі қатар - сенің жағың.','4 тасы бар отауды табу керек.','Төменгі 4-отауды бас.'],
                success:'Дұрыс! Бір тас таңдалған отауда қалды, қалғандары ары қарай тарады.',
                fail:'Бірдеңе дұрыс болмады. "Қайта" басып, қайталап көр.'
            },
            {
                tab:'1 ТАС',
                title:'2. Бір таспен жүріс',
                text:'<p>Отауда бір ғана тас болса, ол орнында қалмайды. Ол келесі отауға өтеді.</p><ul><li>Бұл ерекше жағдай.</li><li>Бастапқы отау бос қалады.</li><li>Келесі отау +1 тас алады.</li></ul>',
                task:'Тапсырма: бір тасы бар отауды бас.',
                hints:['Бір тас өз отауында қалмайды.','Ол оң жақтағы келесі отауға өтеді.','Төменгі 8-отауды бас.'],
                success:'Дұрыс! Бір тас келесі отауға өтті, бастапқы отау бос қалды.',
                fail:'Әзір шықпады. "Қайта" арқылы басынан көр.'
            },
            {
                tab:'АЛУ',
                title:'3. Жұп отауды алу',
                text:'<p>Соңғы тас қарсылас жағына түсіп, сол отаудағы тастар санын жұп қылса, алу болады.</p><ul><li>Соңғы тас қарсылас отауына түсуі керек.</li><li>Қосылғаннан кейін 2, 4, 6, 8... болуы керек.</li><li>Ол отаудағы барлық тас сенің қазаныңа кетеді.</li></ul>',
                task:'Тапсырма: қарсыластан 2 тас алатын жүрісті тап.',
                hints:['Қарсылас жағына жету керек.','Қарсылас жағында 1 тасы бар отау бар.','Төменгі 7-отауды бас.'],
                success:'Дұрыс! Соңғы тас 2 қылды, сондықтан отау сенің қазаныңа алынды.',
                fail:'Жүріс орындалды, бірақ алу болмады.'
            },
            {
                tab:'ТҰЗДЫҚ',
                title:'4. Тұздық жасау',
                text:'<p>Тұздық соңғы тас қарсылас отауына түсіп, онда дәл 3 тас болғанда пайда болады.</p><ul><li>Тұздықты ойын ішінде бір рет қана алуға болады.</li><li>9-отаудан тұздық алуға болмайды.</li><li>Тұздық ойын соңына дейін қалады.</li></ul>',
                task:'Тапсырма: қарсылас жағында тұздық жаса.',
                hints:['Тұздық дәл 3 тас болғанда ғана пайда болады.','Қарсылас жағында 2 тасы бар отау бар.','Төменгі 7-отауды бас.'],
                success:'Дұрыс! Тұздық пайда болды. Енді бұл отау қақпан сияқты жұмыс істейді.',
                fail:'Жүріс орындалды, бірақ тұздық пайда болмады.'
            },
            {
                tab:'ЖИНАУ',
                title:'5. Тұздық қалай жұмыс істейді',
                text:'<p>Сенде тұздық болса, оған түскен әр тас отауда қалмай, бірден сенің қазаныңа кетеді.</p><ul><li>Күлгін "Т" - сенің тұздығың.</li><li>Тас сол жерге түседі.</li><li>Қазаныңдағы есеп өседі.</li></ul>',
                task:'Тапсырма: бір тас сенің тұздығыңа түсетін жүріс жаса.',
                hints:['Тұздық қарсылас жағында тұр.','Тастарды сол отау арқылы өткізу керек.','Төменгі 9-отауды бас.'],
                success:'Дұрыс! Бір тас тұздыққа түсіп, бірден қазанға кетті.',
                fail:'Тас тұздыққа түспеді. Тағы көр.'
            },
            {
                tab:'ТЫЙЫМ',
                title:'6. Айна тұздыққа тыйым',
                text:'<p>Қарсылас жағында 3 тас жасасаң да, тұздық әрдайым рұқсат емес. Қарсыласта дәл сондай нөмірлі тұздық болса, жаңа тұздық жасауға болмайды.</p><ul><li>Қарсыласта 4-отауда тұздық бар.</li><li>Сен қарсыластың 4-отауын 3 тас қыла аласың.</li><li>Бірақ жаңа тұздық пайда болмайды - бұл тыйым салынған.</li></ul>',
                task:'Тапсырма: жүріс жасап, тұздық жасалмайтынын тексер.',
                hints:['Мұнда қақпан бар: 3 тас болады, бірақ тұздыққа тыйым бар.','Себебі қарсыласта сондай нөмірлі тұздық бар.','Төменгі 9-отауды бас.'],
                success:'Дұрыс! Отауда 3 тас болды, бірақ бірдей нөмір тыйымынан тұздық пайда болмады.',
                fail:'Тыйым тексерісі дұрыс істемеді. Тұздық логикасын қарау керек.'
            },
            {
                tab:'ҚОРҒАНЫС',
                title:'7. Тұздықтан қорғану',
                text:'<p>Қорғаныс - тек тас бермеу емес. Кейде ең маңыздысы - қарсыласқа тұздық жасатпау.</p><ul><li>Сенің 2 тасы бар отауларың қауіпті.</li><li>Қарсылас соңғы тасын сонда түсіруі мүмкін.</li><li>3 болса - ол тұздық алады.</li></ul>',
                task:'Тапсырма: өз жағыңдағы тұздық қаупін жой.',
                hints:['2 тасы бар өз отауыңа қара.','Қарсылас оны дәл 3 қыла алады.','Төменгі 1-отауды басып, тас санын өзгерт.'],
                success:'Дұрыс! Қауіпті отауды өзгертіп, тұздық қаупін жойдың.',
                fail:'Тұздық қаупі әлі қалды.'
            },
            {
                tab:'82',
                title:'8. 82-ге жеткізу',
                text:'<p>Жеңіс үшін 81 тастан көп жинау керек. Яғни 82 тас жеңіске жеткілікті.</p><ul><li>Сенде қазір 80 тас бар.</li><li>Тағы 2 тас алу керек.</li><li>Дұрыс жүріс ойынды бірден аяқтайды.</li></ul>',
                task:'Тапсырма: есепті 82-ге жеткізетін жүрісті тап.',
                hints:['Саған бар болғаны 2 тас керек.','Жұп отауды алатын қарапайым жүрісті ізде.','Төменгі 7-отауды бас.'],
                success:'Дұрыс! Есеп 82 болды - бұл жеңіс шегі.',
                fail:'82-ге жетпеді. Басқа жүрісті көр.'
            }
        ],
        ru:[
            {
                tab:'ХОД',
                title:'1. Обычный ход',
                text:'<p>Если в выбранной лунке больше одного камня, один камень остаётся на месте, а остальные раскладываются по следующим лункам.</p><ul><li>Нажми на 4-ю лунку снизу.</li><li>В ней 4 камня.</li><li>Один останется, остальные три пойдут дальше.</li></ul>',
                task:'Задание: сделай обычный ход и посмотри, как камни распределяются.',
                hints:['Смотри на нижний ряд - это твоя сторона.','Нужна лунка, где 4 камня.','Нажми 4-ю лунку снизу.'],
                success:'Дұрыс! Один камень остался в выбранной лунке, остальные разошлись дальше.',
                fail:'Что-то пошло не так. Нажми "Сброс" и повтори.'
            },
            {
                tab:'1 КАМЕНЬ',
                title:'2. Ход одним камнем',
                text:'<p>Если в лунке лежит только один камень, он не остаётся на месте. Он просто переходит в следующую лунку.</p><ul><li>Это особый случай.</li><li>Источник становится пустым.</li><li>Следующая лунка получает +1 камень.</li></ul>',
                task:'Задание: нажми на лунку с одним камнем.',
                hints:['Один камень не остаётся в своей лунке.','Он переходит в следующую лунку справа.','Нажми 8-ю лунку снизу.'],
                success:'Дұрыс! Один камень ушёл в следующую лунку, а исходная стала пустой.',
                fail:'Не получилось. Попробуй заново через "Сброс".'
            },
            {
                tab:'ЗАХВАТ',
                title:'3. Захват чётной лунки',
                text:'<p>Захват происходит, если последний камень попал на сторону соперника и сделал количество камней в этой лунке чётным.</p><ul><li>Последний камень должен попасть к сопернику.</li><li>После добавления должно стать 2, 4, 6, 8...</li><li>Все камни из этой лунки уходят в твой қазан.</li></ul>',
                task:'Задание: найди ход, который заберёт 2 камня у соперника.',
                hints:['Нужно дойти до стороны соперника.','На стороне соперника есть лунка с 1 камнем.','Нажми 7-ю лунку снизу.'],
                success:'Дұрыс! Последний камень сделал 2, поэтому лунка была очищена в твой қазан.',
                fail:'Ход выполнен, но захвата не получилось.'
            },
            {
                tab:'ТҰЗДЫҚ',
                title:'4. Создание тұздықа',
                text:'<p>Тұздық появляется, если последний камень попал в лунку соперника и сделал там ровно 3 камня.</p><ul><li>Тұздық можно получить только один раз за игру.</li><li>Нельзя делать тұздық в 9-й лунке.</li><li>Тұздық остаётся до конца партии.</li></ul>',
                task:'Задание: создай тұздық на стороне соперника.',
                hints:['Тұздық появляется только при ровно 3 камнях.','На стороне соперника есть лунка с 2 камнями.','Нажми 7-ю лунку снизу.'],
                success:'Дұрыс! Получился тұздық. Теперь эта лунка будет работать как ловушка.',
                fail:'Ход выполнен, но тұздық не появился.'
            },
            {
                tab:'АВТО-СБОР',
                title:'5. Как работает тұздық',
                text:'<p>Если у тебя уже есть тұздық, каждый камень, который попадает туда, не остаётся в лунке, а сразу уходит в твой қазан.</p><ul><li>Фиолетовая "Т" - это твой тұздық.</li><li>Камень попадает туда.</li><li>Счёт в твоём қазане увеличивается.</li></ul>',
                task:'Задание: сделай ход так, чтобы один камень попал в твой тұздық.',
                hints:['Тұздық уже стоит на стороне соперника.','Нужно провести камни через эту лунку.','Нажми 9-ю лунку снизу.'],
                success:'Дұрыс! Один камень попал в тұздық и сразу ушёл в твой қазан.',
                fail:'Камень не попал в тұздық. Попробуй ещё раз.'
            },
            {
                tab:'ЗАПРЕТ',
                title:'6. Запрет зеркального тұздықа',
                text:'<p>Даже если ты сделал 3 камня на стороне соперника, тұздық не всегда разрешён. Нельзя создавать тұздық в лунке с тем же номером, где уже есть тұздық соперника.</p><ul><li>У соперника уже есть тұздық в 4-й лунке.</li><li>Ты можешь сделать 3 камня в 4-й лунке соперника.</li><li>Но новый тұздық не появится - это запрещено.</li></ul>',
                task:'Задание: сделай ход и убедись, что тұздық НЕ создаётся.',
                hints:['Здесь ловушка: 3 камня получится, но тұздық запрещён.','Причина - у соперника уже есть тұздық с таким же номером.','Нажми 9-ю лунку снизу.'],
                success:'Дұрыс! В лунке стало 3, но тұздық не появился из-за запрета одинакового номера.',
                fail:'Проверка запрета не сработала. Нужно проверить логику тұздықа.'
            },
            {
                tab:'ЗАЩИТА',
                title:'7. Защита от тұздықа',
                text:'<p>Защита - это не только не отдавать камни. Иногда главное - не дать сопернику создать тұздық.</p><ul><li>Опасны твои лунки с 2 камнями.</li><li>Соперник может добавить туда последний камень.</li><li>Если станет 3 - он получит тұздық.</li></ul>',
                task:'Задание: убери угрозу тұздықа на своей стороне.',
                hints:['Смотри на свою лунку с 2 камнями.','Соперник может сделать там ровно 3.','Нажми 1-ю лунку снизу, чтобы изменить число камней.'],
                success:'Дұрыс! Ты изменил опасную лунку и убрал угрозу тұздықа.',
                fail:'Угроза тұздықа всё ещё осталась.'
            },
            {
                tab:'82',
                title:'8. Добрать до 82',
                text:'<p>Для победы нужно набрать больше 81 камня. То есть 82 камня уже достаточно для выигрыша.</p><ul><li>У тебя уже 80 камней.</li><li>Нужно забрать ещё 2.</li><li>Правильный ход сразу завершает игру.</li></ul>',
                task:'Задание: найди ход, который доведёт счёт до 82.',
                hints:['Тебе нужно всего 2 камня.','Ищи обычный захват чётной лунки.','Нажми 7-ю лунку снизу.'],
                success:'Дұрыс! Счёт стал 82 - это победный рубеж.',
                fail:'До 82 не дошло. Попробуй другой ход.'
            }
        ],
        en:[
            {
                tab:'MOVE',
                title:'1. Basic Move',
                text:'<p>If the selected pit has more than one stone, one stone stays in place and the rest are distributed into the following pits.</p><ul><li>Tap the 4th pit on the bottom row.</li><li>It has 4 stones.</li><li>One stays, the other three move forward.</li></ul>',
                task:'Task: make a basic move and watch how the stones spread.',
                hints:['The bottom row is your side.','Look for the pit with 4 stones.','Tap the 4th pit on the bottom row.'],
                success:'Correct! One stone stayed in the selected pit and the rest moved forward.',
                fail:'Something went wrong. Press "Reset" and try again.'
            },
            {
                tab:'1 STONE',
                title:'2. Moving One Stone',
                text:'<p>If a pit contains only one stone, it does not stay in place. It simply moves to the next pit.</p><ul><li>This is a special case.</li><li>The source pit becomes empty.</li><li>The next pit gets +1 stone.</li></ul>',
                task:'Task: tap the pit with one stone.',
                hints:['One stone does not stay in its own pit.','It moves to the next pit on the right.','Tap the 8th pit on the bottom row.'],
                success:'Correct! The one stone moved to the next pit, and the source pit became empty.',
                fail:'Not quite. Try again with "Reset".'
            },
            {
                tab:'CAPTURE',
                title:'3. Capturing an Even Pit',
                text:'<p>A capture happens when the last stone lands on the opponent side and makes that pit contain an even number of stones.</p><ul><li>The last stone must land on the opponent side.</li><li>After adding it, the pit must have 2, 4, 6, 8...</li><li>All stones from that pit go to your kazan.</li></ul>',
                task:'Task: find the move that captures 2 opponent stones.',
                hints:['You need to reach the opponent side.','There is an opponent pit with 1 stone.','Tap the 7th pit on the bottom row.'],
                success:'Correct! The last stone made 2, so the pit was captured into your kazan.',
                fail:'The move happened, but there was no capture.'
            },
            {
                tab:'TUZDYK',
                title:'4. Creating a Tuzdyk',
                text:'<p>A tuzdyk appears when the last stone lands in an opponent pit and makes exactly 3 stones there.</p><ul><li>You can create only one tuzdyk per game.</li><li>You cannot create a tuzdyk in the 9th pit.</li><li>A tuzdyk stays until the end of the game.</li></ul>',
                task:'Task: create a tuzdyk on the opponent side.',
                hints:['A tuzdyk appears only at exactly 3 stones.','There is an opponent pit with 2 stones.','Tap the 7th pit on the bottom row.'],
                success:'Correct! A tuzdyk appeared. This pit now works like a trap.',
                fail:'The move happened, but no tuzdyk appeared.'
            },
            {
                tab:'AUTO',
                title:'5. How Tuzdyk Works',
                text:'<p>If you already have a tuzdyk, every stone that lands there goes straight to your kazan instead of staying in the pit.</p><ul><li>The purple "T" is your tuzdyk.</li><li>A stone lands there.</li><li>Your kazan score increases.</li></ul>',
                task:'Task: make a move so one stone lands in your tuzdyk.',
                hints:['Your tuzdyk is already on the opponent side.','You need to move stones through that pit.','Tap the 9th pit on the bottom row.'],
                success:'Correct! One stone landed in the tuzdyk and went straight to your kazan.',
                fail:'The stone did not reach the tuzdyk. Try again.'
            },
            {
                tab:'BAN',
                title:'6. Mirror Tuzdyk Ban',
                text:'<p>Even if you make 3 stones on the opponent side, a tuzdyk is not always allowed. You cannot create a tuzdyk in the same-numbered pit where the opponent already has one.</p><ul><li>The opponent already has a tuzdyk in pit 4.</li><li>You can make 3 stones in the opponent 4th pit.</li><li>But a new tuzdyk will not appear - it is forbidden.</li></ul>',
                task:'Task: make the move and confirm that no tuzdyk is created.',
                hints:['This is a trap: it will become 3 stones, but tuzdyk is forbidden.','The reason is that the opponent already has a tuzdyk with the same number.','Tap the 9th pit on the bottom row.'],
                success:'Correct! The pit became 3, but no tuzdyk appeared because same-number tuzdyks are forbidden.',
                fail:'The ban check did not work. The tuzdyk logic needs checking.'
            },
            {
                tab:'DEFENSE',
                title:'7. Defending Against Tuzdyk',
                text:'<p>Defense is not only about avoiding captures. Sometimes the key is stopping the opponent from creating a tuzdyk.</p><ul><li>Your pits with 2 stones are dangerous.</li><li>The opponent can add the last stone there.</li><li>If it becomes 3, they get a tuzdyk.</li></ul>',
                task:'Task: remove the tuzdyk threat on your side.',
                hints:['Look at your pit with 2 stones.','The opponent can make it exactly 3.','Tap the 1st pit on the bottom row to change the count.'],
                success:'Correct! You changed the dangerous pit and removed the tuzdyk threat.',
                fail:'The tuzdyk threat is still there.'
            },
            {
                tab:'82',
                title:'8. Reaching 82',
                text:'<p>To win, you need more than 81 stones. That means 82 stones is enough to win.</p><ul><li>You already have 80 stones.</li><li>You need 2 more.</li><li>The right move ends the game immediately.</li></ul>',
                task:'Task: find the move that brings your score to 82.',
                hints:['You only need 2 stones.','Look for a normal even-pit capture.','Tap the 7th pit on the bottom row.'],
                success:'Correct! The score reached 82 - the winning mark.',
                fail:'You did not reach 82. Try another move.'
            }
        ]
    };

    // Барлық интерфейс мәтіні осы dict ішінде.
    // HTML беттері data-i18n атрибуты арқылы осы кілттерді қолданады.
    const dict = {
        kk:{
            common:{
                language:'Тіл',
                rotateTitle:'Телефонды бұрыңыз',
                rotateText:'Ойын тақтасы көлденең экранға арналған.',
                rotateHint:'Жалғастыру үшін телефонды landscape режиміне бұрыңыз.',
                backMenu:'< МӘЗІР',
                menu:'Мәзір',
                close:'Жабу'
            },
            menu:{
                pageTitle:'PixelQuest: Басты мәзір',
                gameTitle:'ТОҒЫЗҚҰМАЛАҚ<br>ҰЛТТЫҚ ОЙЫН СИМУЛЯТОРЫ',
                bot:'БОТҚА ҚАРСЫ ОЙНАУ',
                tutorial:'ОҚЫТУ / ЕРЕЖЕЛЕР',
                online:'ОНЛАЙН ОЙЫН',
                rating:'РЕЙТИНГ / ПРОФИЛЬ',
                onlineTitle:'ОНЛАЙН',
                ratingTitle:'РЕЙТИНГ',
                noAccount:'АККАУНТ ТАҢДАЛМАҒАН',
                ratingLabel:'Рейтинг',
                noRank:'РАНГ ЖОҚ',
                loginPrompt:'Аккаунтқа кіріңіз',
                match:'Іріктеу',
                createRoom:'Бөлме құру',
                joinRoom:'Бөлмеге кіру',
                roomCode:'БӨЛМЕ КОДЫ',
                leadersTitle:'ҮЗДІК 5 ОЙЫНШЫ',
                nick:'НИК',
                password:'ҚҰПИЯСӨЗ',
                register:'Тіркелу',
                login:'Кіру',
                logout:'Аккаунттан шығу',
                profileReady:'Профиль дайын',
                loading:'Жүктелуде...',
                leadersUnavailable:'Лидерлер қолжетімсіз',
                leadersEmpty:'Лидерлер тізімі бос',
                createAccount:'Аккаунт жасалуда...',
                loggingIn:'Кіру...',
                accountCreated:'Аккаунт жасалды',
                loginDone:'Кіру орындалды',
                serverStart:'Серверді іске қосыңыз: node server.js',
                nickError:'Ник кемінде 2 таңба',
                passwordError:'Құпиясөз кемінде 3 таңба',
                codeError:'Бөлме коды 6 цифр болуы керек'
            },
            ranks:{
                'NO RANK':'РАНГ ЖОҚ',
                BRONZE:'ҚОЛА',
                SILVER:'КҮМІС',
                GOLD:'АЛТЫН',
                PLATINUM:'ПЛАТИНА',
                DIAMOND:'АЛМАЗ'
            },
            bot:{
                pageTitle:'PixelQuest: Тоғызқұмалақ',
                guideTitle:'PixelQuest: Нұсқаулық',
                guide1:'1. Төменгі қатар - сіздің ұяшықтар.',
                guide2:'2. Ұяшықты таңдап, тастарды таратыңыз.',
                guide3:'3. Соңғы тас қарсыластың ұяшығын жұп қылса - тастар сіздікі!',
                preview:'Жүрісті көрсету',
                difficulty:'Қиындық:',
                easy:'Оңай',
                normal:'Орташа',
                hard:'Қиын',
                reset:'Қайта бастау',
                playerKazan:'СІЗДІҢ ҚАЗАНЫҢЫЗ: {count}',
                enemyKazan:'ҚАРСЫЛАС ҚАЗАНЫ: {count}',
                yourTurn:'СІЗДІҢ КЕЗЕГІҢІЗ',
                enemyThinking:'ҚАРСЫЛАС ОЙЛАНУДА...',
                playerWin:'СІЗ ЖЕҢДІҢІЗ!',
                enemyWin:'ҚАРСЫЛАС ЖЕҢДІ!',
                draw:'ТЕҢ ОЙЫН (81:81)',
                gameOver:'ОЙЫН БІТТІ - {winner}',
                playerTuzdyk:'СІЗ ТҰЗДЫҚ АЛДЫҢЫЗ!',
                enemyTuzdyk:'ҚАРСЫЛАС ТҰЗДЫҚ АЛДЫ!',
                confirmMenu:'Мәзірге шығасыз ба? Ботпен қазіргі ойын аяқталады.'
            },
            online:{
                pageTitle:'PixelQuest: Онлайн',
                status:'ОНЛАЙН',
                preview:'ЖҮРІСТІ КӨРСЕТУ',
                rematch:'ЖАҢА ОЙЫН',
                serverOn:'SERVER ON',
                serverOff:'SERVER OFF',
                enemyKazan:'ҚАРСЫЛАС ҚАЗАНЫ: {count}',
                playerKazan:'СІЗДІҢ ҚАЗАНЫҢЫЗ: {count}',
                namedKazan:'{name} ҚАЗАНЫ: {count}',
                autoQueue:'АВТОІРІКТЕУ...',
                roomWaiting:'БӨЛМЕ {code}: ҚАРСЫЛАС КҮТІЛУДЕ',
                gameOverDraw:'ОЙЫН БІТТІ - ТЕҢ ОЙЫН',
                ratedWin:'ЖЕҢІС! +{gain} RATING{bonus}',
                casualWin:'СІЗ ЖЕҢДІҢІЗ!',
                ratedLoss:'ЖЕҢІЛІС -{penalty} RATING',
                casualLoss:'ҚАРСЫЛАС ЖЕҢДІ',
                yourTurn:'СІЗДІҢ КЕЗЕГІҢІЗ',
                enemyTurn:'ҚАРСЫЛАС КЕЗЕГІ',
                move:'ЖҮРІС...',
                chooseMode:'МӘЗІРДЕН РЕЖИМ ТАҢДАҢЫЗ',
                startServer:'ІСКЕ ҚОСЫҢЫЗ: NODE SERVER.JS',
                leaveWarning:'Шынымен шығасыз ба? Бұл берілу және жеңіліс болып саналады.'
            },
            tutorial:{
                pageTitle:'PixelQuest: Оқыту',
                title:'ОҚЫТУ',
                subtitle:'ТОҒЫЗҚҰМАЛАҚ ЕРЕЖЕЛЕРІН ИНТЕРАКТИВТІ ҮЙРЕНУ',
                enemy:'ҚАРСЫЛАС: {count}',
                player:'СІЗ: {count}',
                hint:'КЕҢЕС',
                show:'КӨРСЕТУ',
                reset:'ҚАЙТА',
                prev:'АРТҚА',
                next:'АЛҒА',
                choosePit:'Төменгі қатардағы отауды таңда.',
                notQuite:'Дұрыс емес. Тағы көр немесе "Кеңес" бас.',
                moving:'Жүріс орындалуда...'
            }
        },
        ru:{
            common:{
                language:'Язык',
                rotateTitle:'Поверните телефон',
                rotateText:'Игровая доска рассчитана на горизонтальный экран.',
                rotateHint:'Переверните телефон в landscape, чтобы продолжить.',
                backMenu:'< МЕНЮ',
                menu:'Меню',
                close:'Закрыть'
            },
            menu:{
                pageTitle:'PixelQuest: Главное меню',
                gameTitle:'ТОҒЫЗҚҰМАЛАҚ<br>СИМУЛЯТОР НАЦИОНАЛЬНОЙ ИГРЫ',
                bot:'ИГРАТЬ ПРОТИВ БОТА',
                tutorial:'ОБУЧЕНИЕ / ПРАВИЛА',
                online:'ОНЛАЙН ИГРА',
                rating:'РЕЙТИНГ / ПРОФИЛЬ',
                onlineTitle:'ОНЛАЙН',
                ratingTitle:'РЕЙТИНГ',
                noAccount:'АККАУНТ НЕ ВЫБРАН',
                ratingLabel:'Рейтинг',
                noRank:'БЕЗ РАНГА',
                loginPrompt:'Войдите в аккаунт',
                match:'Подбор',
                createRoom:'Создать комнату',
                joinRoom:'Войти в комнату',
                roomCode:'КОД КОМНАТЫ',
                leadersTitle:'ТОП 5 ЛИДЕРОВ',
                nick:'НИК',
                password:'ПАРОЛЬ',
                register:'Регистрация',
                login:'Войти',
                logout:'Выйти из аккаунта',
                profileReady:'Профиль готов',
                loading:'Загрузка...',
                leadersUnavailable:'Лидеры недоступны',
                leadersEmpty:'Список лидеров пуст',
                createAccount:'Создаем аккаунт...',
                loggingIn:'Входим...',
                accountCreated:'Аккаунт создан',
                loginDone:'Вход выполнен',
                serverStart:'Запусти сервер: node server.js',
                nickError:'Ник минимум 2 символа',
                passwordError:'Пароль минимум 3 символа',
                codeError:'Введи 6 цифр кода комнаты'
            },
            ranks:{
                'NO RANK':'БЕЗ РАНГА',
                BRONZE:'БРОНЗА',
                SILVER:'СЕРЕБРО',
                GOLD:'ЗОЛОТО',
                PLATINUM:'ПЛАТИНА',
                DIAMOND:'АЛМАЗ'
            },
            bot:{
                pageTitle:'PixelQuest: Тогызкумалак',
                guideTitle:'PixelQuest: Правила',
                guide1:'1. Нижний ряд - ваши лунки.',
                guide2:'2. Выберите лунку и распределите камни.',
                guide3:'3. Если последний камень сделал лунку соперника чётной - камни ваши!',
                preview:'Подсветка хода',
                difficulty:'Сложность:',
                easy:'Легко',
                normal:'Средне',
                hard:'Сложно',
                reset:'Рестарт',
                playerKazan:'ВАШ ҚАЗАН: {count}',
                enemyKazan:'ҚАЗАН СОПЕРНИКА: {count}',
                yourTurn:'ВАШ ХОД',
                enemyThinking:'СОПЕРНИК ДУМАЕТ...',
                playerWin:'ВЫ ПОБЕДИЛИ!',
                enemyWin:'СОПЕРНИК ПОБЕДИЛ!',
                draw:'НИЧЬЯ (81:81)',
                gameOver:'ИГРА ОКОНЧЕНА - {winner}',
                playerTuzdyk:'ВЫ ВЗЯЛИ ТҰЗДЫҚ!',
                enemyTuzdyk:'СОПЕРНИК ВЗЯЛ ТҰЗДЫҚ!',
                confirmMenu:'Выйти в меню? Текущая партия с ботом закончится.'
            },
            online:{
                pageTitle:'PixelQuest: Онлайн',
                status:'ОНЛАЙН',
                preview:'ПОДСВЕТКА',
                rematch:'НОВАЯ ИГРА',
                serverOn:'SERVER ON',
                serverOff:'SERVER OFF',
                enemyKazan:'ҚАЗАН СОПЕРНИКА: {count}',
                playerKazan:'ВАШ ҚАЗАН: {count}',
                namedKazan:'{name} ҚАЗАН: {count}',
                autoQueue:'АВТОПОДБОР...',
                roomWaiting:'КОМНАТА {code}: ЖДЕМ СОПЕРНИКА',
                gameOverDraw:'ИГРА ОКОНЧЕНА - НИЧЬЯ',
                ratedWin:'ПОБЕДА! +{gain} RATING{bonus}',
                casualWin:'ВЫ ПОБЕДИЛИ!',
                ratedLoss:'ПОРАЖЕНИЕ -{penalty} RATING',
                casualLoss:'СОПЕРНИК ПОБЕДИЛ',
                yourTurn:'ВАШ ХОД',
                enemyTurn:'ХОД СОПЕРНИКА',
                move:'ХОД...',
                chooseMode:'ВЫБЕРИТЕ РЕЖИМ В МЕНЮ',
                startServer:'ЗАПУСТИ: NODE SERVER.JS',
                leaveWarning:'Вы точно хотите выйти? Это будет считаться сдачей и поражением.'
            },
            tutorial:{
                pageTitle:'PixelQuest: Обучение',
                title:'ОБУЧЕНИЕ',
                subtitle:'ИНТЕРАКТИВНОЕ ИЗУЧЕНИЕ ПРАВИЛ ТОҒЫЗҚҰМАЛАҚ',
                enemy:'СОПЕРНИК: {count}',
                player:'ВЫ: {count}',
                hint:'ПОДСКАЗКА',
                show:'ПОКАЗАТЬ',
                reset:'СБРОС',
                prev:'НАЗАД',
                next:'ДАЛЬШЕ',
                choosePit:'Выбери лунку на нижнем ряду.',
                notQuite:'Не совсем. Попробуй ещё раз или нажми "Подсказка".',
                moving:'Ход выполняется...'
            }
        },
        en:{
            common:{
                language:'Language',
                rotateTitle:'Rotate Your Phone',
                rotateText:'The game board is designed for a horizontal screen.',
                rotateHint:'Turn your phone to landscape to continue.',
                backMenu:'< MENU',
                menu:'Menu',
                close:'Close'
            },
            menu:{
                pageTitle:'PixelQuest: Main Menu',
                gameTitle:'TOGYZQUMALAQ<br>NATIONAL GAME SIMULATOR',
                bot:'PLAY VS BOT',
                tutorial:'TUTORIAL / RULES',
                online:'ONLINE GAME',
                rating:'RATING / PROFILE',
                onlineTitle:'ONLINE',
                ratingTitle:'RATING',
                noAccount:'NO ACCOUNT SELECTED',
                ratingLabel:'Rating',
                noRank:'NO RANK',
                loginPrompt:'Log in to your account',
                match:'Matchmaking',
                createRoom:'Create Room',
                joinRoom:'Join Room',
                roomCode:'ROOM CODE',
                leadersTitle:'TOP 5 PLAYERS',
                nick:'NAME',
                password:'PASSWORD',
                register:'Register',
                login:'Log In',
                logout:'Log Out',
                profileReady:'Profile ready',
                loading:'Loading...',
                leadersUnavailable:'Leaders unavailable',
                leadersEmpty:'Leaderboard is empty',
                createAccount:'Creating account...',
                loggingIn:'Logging in...',
                accountCreated:'Account created',
                loginDone:'Logged in',
                serverStart:'Start the server: node server.js',
                nickError:'Name must be at least 2 characters',
                passwordError:'Password must be at least 3 characters',
                codeError:'Enter a 6-digit room code'
            },
            ranks:{
                'NO RANK':'NO RANK',
                BRONZE:'BRONZE',
                SILVER:'SILVER',
                GOLD:'GOLD',
                PLATINUM:'PLATINUM',
                DIAMOND:'DIAMOND'
            },
            bot:{
                pageTitle:'PixelQuest: Togyzkumalak',
                guideTitle:'PixelQuest: Guide',
                guide1:'1. The bottom row is your pits.',
                guide2:'2. Choose a pit and distribute the stones.',
                guide3:'3. If the last stone makes an opponent pit even, those stones are yours!',
                preview:'Move preview',
                difficulty:'Difficulty:',
                easy:'Easy',
                normal:'Normal',
                hard:'Hard',
                reset:'Restart',
                playerKazan:'YOUR KAZAN: {count}',
                enemyKazan:'OPPONENT KAZAN: {count}',
                yourTurn:'YOUR TURN',
                enemyThinking:'OPPONENT THINKING...',
                playerWin:'YOU WON!',
                enemyWin:'OPPONENT WON!',
                draw:'DRAW (81:81)',
                gameOver:'GAME OVER - {winner}',
                playerTuzdyk:'YOU TOOK A TUZDYK!',
                enemyTuzdyk:'OPPONENT TOOK A TUZDYK!',
                confirmMenu:'Go back to menu? The current bot game will end.'
            },
            online:{
                pageTitle:'PixelQuest: Online',
                status:'ONLINE',
                preview:'PREVIEW',
                rematch:'NEW GAME',
                serverOn:'SERVER ON',
                serverOff:'SERVER OFF',
                enemyKazan:'OPPONENT KAZAN: {count}',
                playerKazan:'YOUR KAZAN: {count}',
                namedKazan:'{name} KAZAN: {count}',
                autoQueue:'MATCHMAKING...',
                roomWaiting:'ROOM {code}: WAITING FOR OPPONENT',
                gameOverDraw:'GAME OVER - DRAW',
                ratedWin:'VICTORY! +{gain} RATING{bonus}',
                casualWin:'YOU WON!',
                ratedLoss:'DEFEAT -{penalty} RATING',
                casualLoss:'OPPONENT WON',
                yourTurn:'YOUR TURN',
                enemyTurn:'OPPONENT TURN',
                move:'MOVE...',
                chooseMode:'CHOOSE A MODE IN MENU',
                startServer:'START: NODE SERVER.JS',
                leaveWarning:'Are you sure you want to leave? This will count as surrender and defeat.'
            },
            tutorial:{
                pageTitle:'PixelQuest: Tutorial',
                title:'TUTORIAL',
                subtitle:'INTERACTIVE TOGYZQUMALAQ RULES',
                enemy:'OPPONENT: {count}',
                player:'YOU: {count}',
                hint:'HINT',
                show:'SHOW',
                reset:'RESET',
                prev:'BACK',
                next:'NEXT',
                choosePit:'Choose a pit on the bottom row.',
                notQuite:'Not quite. Try again or press "Hint".',
                moving:'Move in progress...'
            }
        }
    };

    // Белгісіз тіл келсе, қауіпсіз түрде қазақ тіліне қайтарады.
    function normalizeLang(lang){
        return SUPPORTED.includes(lang) ? lang : DEFAULT_LANG;
    }

    // Ағымдағы тілді localStorage-дан алады, болмаса html lang мәнін қолданады.
    function getLang(){
        const saved = localStorage.getItem(STORAGE_KEY);
        if(saved){
            return normalizeLang(saved);
        }

        const htmlLang = document.documentElement.getAttribute('lang');
        return normalizeLang(htmlLang || DEFAULT_LANG);
    }

    // "online.yourTurn" сияқты нүктелі кілтті dict ішінен табады.
    function getPath(source, key){
        return key.split('.').reduce((value, part) => value && value[part], source);
    }

    // "{count}" сияқты орынбасарларды нақты мәндермен ауыстырады.
    function format(text, params){
        return String(text).replace(/\{(\w+)\}/g, (match, key) => {
            return params && params[key] !== undefined ? params[key] : match;
        });
    }

    // Негізгі аударма функциясы.
    // Кілт табылмаса DEFAULT_LANG ішінен іздейді, ол да болмаса кілттің өзін қайтарады.
    function t(key, params){
        const lang = getLang();
        const value = getPath(dict[lang], key) ?? getPath(dict[DEFAULT_LANG], key) ?? key;
        return format(value, params);
    }

    // Тілді ауыстырып, бүкіл беттегі мәтінді қайта қолданады.
    // pq:langchange оқиғасы ойын беттеріне статус/қазан сияқты динамикалық мәтінді жаңартуға мүмкіндік береді.
    function setLang(lang){
        const normalized = normalizeLang(lang);
        localStorage.setItem(STORAGE_KEY, normalized);
        document.documentElement.setAttribute('lang', normalized);
        applyTranslations(document);
        syncLanguageControls(document);
        window.dispatchEvent(new CustomEvent('pq:langchange', { detail:{ lang:normalized } }));
    }

    // data-i18n, data-i18n-html, placeholder және aria-label мәтіндерін бір жерден жаңартады.
    function applyTranslations(root){
        const lang = getLang();
        document.documentElement.setAttribute('lang', lang);

        (root || document).querySelectorAll('[data-i18n]').forEach(element => {
            element.textContent = t(element.dataset.i18n);
        });

        (root || document).querySelectorAll('[data-i18n-html]').forEach(element => {
            element.innerHTML = t(element.dataset.i18nHtml);
        });

        (root || document).querySelectorAll('[data-i18n-placeholder]').forEach(element => {
            element.setAttribute('placeholder', t(element.dataset.i18nPlaceholder));
        });

        (root || document).querySelectorAll('[data-i18n-aria-label]').forEach(element => {
            element.setAttribute('aria-label', t(element.dataset.i18nAriaLabel));
        });

        const titleKey = document.body && document.body.dataset.titleKey;
        if(titleKey){
            document.title = t(titleKey);
        }
    }

    // Тіл батырмаларындағы active және aria-pressed күйін нақты тілмен синхрондайды.
    function syncLanguageControls(root){
        const lang = getLang();
        (root || document).querySelectorAll('[data-lang-choice]').forEach(button => {
            const active = button.dataset.langChoice === lang;
            button.classList.toggle('active', active);
            button.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
    }

    // data-lang-choice батырмаларын іске қосады.
    function initLanguageControls(root){
        (root || document).querySelectorAll('[data-lang-choice]').forEach(button => {
            button.addEventListener('click', () => setLang(button.dataset.langChoice));
        });
        syncLanguageControls(root || document);
    }

    // Оқыту бетіне сабақтарды қайтарады.
    // Массивтер көшіріледі, сондықтан tutorial.html оларды өзгерткенде базалық дерек бұзылмайды.
    function getLessons(lang = getLang()){
        const copy = lessonCopy[normalizeLang(lang)] || lessonCopy[DEFAULT_LANG];
        return tutorialBase.map((base, index) => ({
            ...base,
            ...copy[index],
            board:[...base.board],
            kazans:[...base.kazans],
            tuzdyks:[...base.tuzdyks],
            correct:[...base.correct],
            expectedBoard:base.expectedBoard ? [...base.expectedBoard] : undefined,
            hints:[...copy[index].hints]
        }));
    }

    window.PQ_LANG = {
        supported:SUPPORTED,
        getLang,
        setLang,
        t,
        applyTranslations,
        initLanguageControls,
        getLessons,
        dict
    };

    document.addEventListener('DOMContentLoaded', () => {
        applyTranslations(document);
        initLanguageControls(document);
    });
})();
