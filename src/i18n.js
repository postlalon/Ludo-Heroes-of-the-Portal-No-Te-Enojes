// Sistema completo de internacionalización (10 idiomas + Grimorio de Reglas)

export const LANGUAGES = [
  { code: 'es', label: 'Español', flag: '🇪🇸' },
  { code: 'en', label: 'English', flag: '🇺🇸' },
  { code: 'pt', label: 'Português', flag: '🇧🇷' },
  { code: 'fr', label: 'Français', flag: '🇫🇷' },
  { code: 'de', label: 'Deutsch', flag: '🇩🇪' },
  { code: 'it', label: 'Italiano', flag: '🇮🇹' },
  { code: 'ja', label: '日本語', flag: '🇯🇵' },
  { code: 'ko', label: '한국어', flag: '🇰🇷' },
  { code: 'zh', label: '中文', flag: '🇨🇳' },
  { code: 'ru', label: 'Русский', flag: '🇷🇺' },
];

const DICT = {
  es: {
    appTitle: 'Héroes del Portal - No Te Enojes',
    heroTitle: 'HÉROES DEL PORTAL',
    heroKicker: 'Una variación de',
    heroSubTag: 'No Te Enojes y Parchís',
    eyebrow: 'Héroes del Portal • Edición 2.0',
    subtitle: 'Cruza los portales, domina tus pactos arcanos y alterna entre 2D y 3D en cualquier momento.',
    startPlaying: 'Comenzar a Jugar',
    installOn: 'Instalar en',
    appInstalled: 'App Instalada ✓',
    installSub: 'Crea el ícono en tu pantalla de inicio y úsala a pantalla completa',
    installInstalledSub: 'Se actualiza automáticamente desde GitHub / Netlify',
    tabHome: 'Inicio',
    tabOnline: 'Online',
    tabTv: 'TV y Remote',
    tabSettings: 'Ajustes',
    back: '← Volver',
    menu: '← Menú',
    exit: '← Salir',
    players: 'Jugadores',
    pawnsPerPlayer: 'Fichas por Jugador',
    pawns: 'Fichas',
    modes: 'Modos de Juego Combinables',
    modeEpic: 'Épico (Habilidades D&D)',
    modeCodicia: 'Codicia (+$ / -$)',
    modeDominacion: 'Dominación (Capturas)',
    modeProgreso: 'Progreso (3 Niveles)',
    pawnValueLabel: 'Valor por captura ($)',
    domTargetLabel: 'Capturas para Ganar (Dominación)',
    playersBotsAbilities: 'Jugadores, Bots y Habilidades',
    usesLabel: 'Usos:',
    beginMatch: 'Comenzar Invocación',
    startMatch: 'Iniciar Partida',
    board: 'Tablero',
    view3d: '3D',
    view2d: '2D',
    rules: 'Reglas',
    rollDice: 'Tirar Dado',
    currentTurn: 'Turno Actual',
    endTurn: 'Finalizar Turno',
    settingsTitle: 'Ajustes',
    language: 'Idioma',
    languageSub: 'Cambia el idioma de toda la aplicación',
    activeBoard: 'Tablero activo',
    boardBuilder: 'Taller de Tableros',
    boardBuilderSub: 'Ensambla tu propio tablero por partes',
    defaultView: 'Vista predeterminada al iniciar',
    menuMusic: 'Música del menú',
    menuMusicSub: 'Melodía ambiental de arpa en el menú',
    viewOnGithub: 'Ver en GitHub',
    sfxAudio: 'Efectos de sonido RPG',
    sfxAudioSub: 'Dados, capturas, portales, subida de nivel y fanfarria',
    shakeToRoll: 'Agitar teléfono para tirar',
    shakeToRollSub: 'Activa el sensor de movimiento al usar el Modo Mando',
    secApp: 'APLICACIÓN',
    secAppearance: 'APARIENCIA Y TABLERO',
    secAudio: 'AUDIO Y SENSACIONES',
    secRules: 'GRIMORIO Y FICHAS PERSONALIZADAS',
    activeBoardSub: 'carga tu propia imagen o cambia estilo',
    defaultViewCurrent: 'Actual:',
    view3dDesc: '3D Interactivo (Three.js)',
    view2dDesc: '2D Clásico',
    localPawnsTitle: 'Fichas PNG circulares locales',
    githubTitle: 'Héroes del Portal (Open Source)',
    clickDiceToRoll: 'Haz clic en el dado para tirar',
    tvRollHint: 'Tira desde el teléfono o directo aquí en TV',
    choosePawnSteps: 'Elige una ficha',
    stepsWord: 'pasos',
    chooseOption: 'Elige una opción...',
    shieldActivate: '🛡️ Activar Escudo (Nv.2)',
    shieldCancel: 'Cancelar Escudo',
    tvSharedActive: '📱 Teléfono compartido + control en TV activo',
    tvIndActive: '📱 Teléfonos individuales + control en TV activo',
    skinCustom: 'Personalizado (Imagen cargada)',
    pawnNumbers: 'Números en fichas (2D)',
    pawnNumbersSub: 'Muestra el número encima de cada ficha en modo 2D',
    rulesGrimoire: 'Grimorio de Reglas',
    rulesGrimoireSub: 'Consulta todas las reglas, portales y modos',
    closeGrimoire: 'Cerrar Grimorio',
    githubSection: 'PROYECTO EN GITHUB',
    githubSub: 'Código abierto, novedades y capturas',
    onlineEyebrow: 'Salas en Tiempo Real',
    onlineTitle: 'Multijugador Online',
    onlineSub: 'Cada jugador ve el tablero 2D/3D en su dispositivo y controla sus propios turnos.',
    createRoomSection: 'CREAR NUEVA SALA',
    yourName: 'Tu nombre de invocador',
    joinCodeSection: 'UNIRSE CON CÓDIGO',
    roomCodeLabel: 'Código de sala (4 letras)',
    createOnline: 'Crear Sala Online',
    joinBoard: 'Entrar con Tablero',
    tvEyebrow: 'Pantalla Grande + Teléfonos',
    tvTitle: 'TV y Remote',
    tvSub: 'Abre el tablero en tu TV o conecta este teléfono como control remoto para tirar los dados.',
    openOnTvSection: 'ABRIR EN ESTA PANTALLA (MODO TV)',
    tvIndTitle: 'TV — Cada jugador con su teléfono',
    tvIndSub: 'Escanean el QR y cada quien controla su color (también controlable desde la TV)',
    tvSharedTitle: 'TV — Un solo teléfono para todos',
    tvSharedSub: 'Un único celular sirve como mando compartido que van pasando turno a turno',
    connectPhoneSection: 'CONECTAR ESTE TELÉFONO COMO REMOTE',
    joinTvByCode: 'Unirse a una TV por código',
    connectRemote: 'Conectar Remote',
    wiiPointer: 'Vara Mágica',
    scepterMode: 'Cetro Táctil',
    wiiClick: 'Click',
    wiiRecenter: 'Centrar Vara',
    rollShort: 'TIRAR',
    tapOrShake: 'Toca TIRAR o agita el teléfono',
    passPhoneTo: 'PASA EL TELÉFONO A:',
    cameraIso: 'Isométrica',
    cameraTop: 'Cenital',
    cameraCinema: 'Cinemática',
    boardPickerTitle: 'Seleccionar o Cargar Tablero',
    boardPickerSub: 'El tablero elegido se proyecta automáticamente tanto en 2D como en 3D.',
    skinOriginal: 'Original (Héroes del Portal)',
    skinVector: 'Vectorial Limpio',
    openBuilder: '🛠️ Abrir Taller de Tableros (ensamblar por partes)',
    done: 'Listo',
    entryTitle: 'Entrada a la Meta',
    entrySub: 'Estás en tu casilla de entrada. ¿Deseas entrar a tu camino final?',
    enterFinalBtn: '👑 Entrar a la Meta',
    keepGoingBtn: '🔄 Seguir dando la vuelta',
    portalTitle: 'Portal Dimensional',
    portalSub: 'Estás sobre un portal. ¿Quieres entrar al Nexo Central?',
    enterPortalBtn: '🌀 Entrar al Portal',
    skipPortalBtn: '➡️ Avanzar normal',
    strategicTitle: 'Maestro Estratégico',
    strategicSub: '¿Cómo deseas usar tu tirada?',
    championKicker: '✦ CAMPEÓN DEL PORTAL ✦',
    winsExcl: 'GANA',
    statSteps: '👣 Casillas',
    statCaptures: '⚔️ Capturas',
    statDeaths: '💀 Muertes',
    statPortals: '🌀 Portales',
    statSixes: '🎲 Seis',
    shareVictory: '📤 Presumir Victoria',
    copiedShare: '✓ ¡Copiado para presumir!',
    playerCol: 'Jugador',
    playAgain: 'Jugar de Nuevo',
    human: 'Humano',
    bot: 'Autómata',
    local: 'LOCAL',
    room: 'SALA',
    resumeMatch: 'Reanudar partida',
    publicRooms: 'Salas Públicas',
    createOrCode: 'Crear / Código',
    roomVisibility: 'Visibilidad de la sala',
    roomPrivate: 'Privada (Solo con código)',
    roomPublic: 'Pública (Visible para todos)',
    roomNameLabel: 'Nombre de la sala pública',
    playerColorsLabel: 'Colores activos (mínimo 2)',
    hostBadge: 'Anfitrión',
    pauseLabel: 'Pausar',
    notificationsLabel: 'Notificaciones',
    rematchBtn: '⚔️ Revancha',
    sendCodiciaPay: '💸 Enviar datos de cobro',
    resendCodiciaPay: '✓ Cobro enviado (Reenviar)',
  },
  en: {
    appTitle: 'Ludo - Heroes of the Portal',
    heroTitle: 'HEROES OF THE PORTAL',
    heroKicker: 'A variation of',
    heroSubTag: 'Ludo & Parcheesi',
    eyebrow: 'Heroes of the Portal • Edition 2.0',
    subtitle: 'Cross the portals, master D&D-inspired game modes, and switch between 2D and 3D anytime.',
    startPlaying: 'Start Playing',
    installOn: 'Install on',
    appInstalled: 'App Installed ✓',
    installSub: 'Add the icon to your home screen and play fullscreen',
    installInstalledSub: 'Auto-updates from GitHub / Netlify',
    tabHome: 'Home',
    tabOnline: 'Online',
    tabTv: 'TV & Remote',
    tabSettings: 'Settings',
    back: '← Back',
    menu: '← Menu',
    exit: '← Leave',
    players: 'Players',
    pawnsPerPlayer: 'Pawns per Player',
    pawns: 'Pawns',
    modes: 'Combinable Game Modes',
    modeEpic: 'Epic (D&D Abilities)',
    modeCodicia: 'Greed (+$ / -$)',
    modeDominacion: 'Domination (Captures)',
    modeProgreso: 'Progress (3 Levels)',
    pawnValueLabel: 'Value per capture ($)',
    domTargetLabel: 'Captures to Win (Domination)',
    playersBotsAbilities: 'Players, Bots & Abilities',
    usesLabel: 'Uses:',
    beginMatch: 'Begin Summoning',
    startMatch: 'Start Match',
    board: 'Board',
    view3d: '3D',
    view2d: '2D',
    rules: 'Rules',
    rollDice: 'Roll Dice',
    currentTurn: 'Current Turn',
    endTurn: 'End Turn',
    settingsTitle: 'Settings',
    language: 'Language',
    languageSub: 'Change the language across the entire app',
    activeBoard: 'Active Board',
    boardBuilder: 'Board Builder Workshop',
    boardBuilderSub: 'Assemble your own custom board piece by piece',
    defaultView: 'Default view on start',
    menuMusic: 'Menu music',
    menuMusicSub: 'Ambient harp melody in the menu',
    viewOnGithub: 'View on GitHub',
    sfxAudio: 'RPG sound effects',
    sfxAudioSub: 'Dice, captures, portals, level-ups & victory fanfare',
    shakeToRoll: 'Shake phone to roll',
    shakeToRollSub: 'Enable motion sensor while using Remote Mode',
    secApp: 'APPLICATION',
    secAppearance: 'APPEARANCE & BOARD',
    secAudio: 'AUDIO & HAPTICS',
    secRules: 'GRIMOIRE & CUSTOM PAWNS',
    activeBoardSub: 'upload your own image or switch style',
    defaultViewCurrent: 'Current:',
    view3dDesc: 'Interactive 3D (Three.js)',
    view2dDesc: 'Classic 2D',
    localPawnsTitle: 'Local circular PNG pawns',
    githubTitle: 'Heroes of the Portal (Open Source)',
    clickDiceToRoll: 'Click the dice to roll',
    tvRollHint: 'Roll from your phone or right here on TV',
    choosePawnSteps: 'Choose a pawn',
    stepsWord: 'steps',
    chooseOption: 'Choose an option...',
    shieldActivate: '🛡️ Activate Shield (Lv.2)',
    shieldCancel: 'Cancel Shield',
    tvSharedActive: '📱 Shared phone + TV controls active',
    tvIndActive: '📱 Individual phones + TV controls active',
    skinCustom: 'Custom (Uploaded image)',
    pawnNumbers: 'Pawn numbers (2D)',
    pawnNumbersSub: 'Show the number badge on top of each pawn in 2D mode',
    rulesGrimoire: 'Rules Grimoire',
    rulesGrimoireSub: 'Read all rules, portals, and game modes',
    closeGrimoire: 'Close Grimoire',
    githubSection: 'GITHUB PROJECT',
    githubSub: 'Open source code, updates & screenshots',
    onlineEyebrow: 'Real-Time Rooms',
    onlineTitle: 'Online Multiplayer',
    onlineSub: 'Each player sees the 2D/3D board on their device and controls their own turns.',
    createRoomSection: 'CREATE NEW ROOM',
    yourName: 'Your summoner name',
    joinCodeSection: 'JOIN WITH CODE',
    roomCodeLabel: 'Room code (4 letters)',
    createOnline: 'Create Online Room',
    joinBoard: 'Join with Board',
    tvEyebrow: 'Big Screen + Phones',
    tvTitle: 'TV & Remote',
    tvSub: 'Open the board on your TV or connect this phone as a remote controller.',
    openOnTvSection: 'OPEN ON THIS SCREEN (TV MODE)',
    tvIndTitle: 'TV — Each player with their phone',
    tvIndSub: 'Scan the QR and each player controls their color (also controllable from TV)',
    tvSharedTitle: 'TV — One shared phone for everyone',
    tvSharedSub: 'Pass a single phone turn by turn as a shared controller',
    connectPhoneSection: 'CONNECT THIS PHONE AS REMOTE',
    joinTvByCode: 'Join a TV by code',
    connectRemote: 'Connect Remote',
    wiiPointer: 'Magic Wand',
    scepterMode: 'Touch Scepter',
    wiiClick: 'Click',
    wiiRecenter: 'Recenter Wand',
    rollShort: 'ROLL',
    tapOrShake: 'Tap ROLL or shake your phone',
    passPhoneTo: 'PASS THE PHONE TO:',
    cameraIso: 'Isometric',
    cameraTop: 'Top View',
    cameraCinema: 'Cinematic',
    boardPickerTitle: 'Select or Upload Board',
    boardPickerSub: 'The selected board automatically renders in both 2D and 3D.',
    skinOriginal: 'Original (Heroes of the Portal)',
    skinVector: 'Clean Vector',
    openBuilder: '🛠️ Open Board Builder Workshop',
    done: 'Done',
    entryTitle: 'Home Stretch Entry',
    entrySub: 'You are on your entry square. Enter your final path?',
    enterFinalBtn: '👑 Enter Home Path',
    keepGoingBtn: '🔄 Keep going around',
    portalTitle: 'Dimensional Portal',
    portalSub: 'You are on a portal. Enter the Central Nexus?',
    enterPortalBtn: '🌀 Enter Portal',
    skipPortalBtn: '➡️ Move normally',
    strategicTitle: 'Strategic Master',
    strategicSub: 'How do you want to use your roll?',
    championKicker: '✦ CHAMPION OF THE PORTAL ✦',
    winsExcl: 'WINS',
    statSteps: '👣 Steps',
    statCaptures: '⚔️ Captures',
    statDeaths: '💀 Deaths',
    statPortals: '🌀 Portals',
    statSixes: '🎲 Sixes',
    shareVictory: '📤 Share Victory',
    copiedShare: '✓ Copied to share!',
    playerCol: 'Player',
    playAgain: 'Play Again',
    human: 'Human',
    bot: 'Automaton',
    local: 'LOCAL',
    room: 'ROOM',
    resumeMatch: 'Resume Match',
    publicRooms: 'Public Rooms',
    createOrCode: 'Create / Code',
    roomVisibility: 'Room Visibility',
    roomPrivate: 'Private (Code only)',
    roomPublic: 'Public (Listed for everyone)',
    roomNameLabel: 'Public room name',
    playerColorsLabel: 'Active colors (min 2)',
    hostBadge: 'Host',
    pauseLabel: 'Pause',
    notificationsLabel: 'Notifications',
    rematchBtn: '⚔️ Rematch',
    sendCodiciaPay: '💸 Send payment info',
    resendCodiciaPay: '✓ Sent (Resend)',
  },
  pt: {
    appTitle: 'Heróis do Portal - Ludo',
    heroTitle: 'HERÓIS DO PORTAL',
    heroKicker: 'Uma variação de',
    heroSubTag: 'Ludo e Parchís',
    subtitle: 'Atravesse os portais, domine modos inspirados em D&D e alterne entre 2D e 3D a qualquer momento.',
    startPlaying: 'Começar a Jogar',
    installOn: 'Instalar em',
    appInstalled: 'App Instalado ✓',
    tabHome: 'Início',
    tabOnline: 'Online',
    tabTv: 'TV e Controle',
    tabSettings: 'Ajustes',
    back: '← Voltar',
    menu: '← Menu',
    exit: '← Sair',
    players: 'Jogadores',
    pawnsPerPlayer: 'Peças por Jogador',
    modes: 'Modos de Jogo Combináveis',
    modeEpic: 'Épico (Habilidades D&D)',
    modeCodicia: 'Ganância (+$ / -$)',
    modeDominacion: 'Dominação (Capturas)',
    modeProgreso: 'Progresso (3 Níveis)',
    domTargetLabel: 'Capturas para Vencer',
    playersBotsAbilities: 'Jogadores, Bots e Habilidades',
    usesLabel: 'Usos:',
    beginMatch: 'Iniciar Invocação',
    startMatch: 'Iniciar Partida',
    board: '🎨 Tabuleiro',
    view3d: '🧊 Vista 3D',
    view2d: '🗺️ Vista 2D',
    rules: 'Regras',
    rollDice: 'Rolar Dado',
    currentTurn: 'Turno Atual',
    endTurn: 'Encerrar Turno',
    settingsTitle: 'Ajustes',
    language: 'Idioma',
    languageSub: 'Altere o idioma de todo o aplicativo',
    rulesGrimoire: 'Grimório de Regras',
    closeGrimoire: 'Fechar Grimório',
    createOnline: 'Criar Sala Online',
    joinBoard: 'Entrar com Tabuleiro',
    connectRemote: 'Conectar Controle',
    wiiPointer: 'Varinha Mágica',
    scepterMode: 'Cetro Tátil',
    wiiClick: 'Click',
    wiiRecenter: 'Centralizar',
    rollShort: 'ROLAR',
    championKicker: '✦ CAMPEÃO DO PORTAL ✦',
    winsExcl: 'VENCEU',
    shareVictory: '📤 Compartilhar Vitória',
    copiedShare: '✓ Copiado!',
    playAgain: 'Jogar Novamente',
    human: 'Humano',
    bot: 'Autômato',
    local: 'LOCAL',
    room: 'SALA',
  },
  fr: {
    appTitle: 'Héros du Portail - Ludo',
    heroTitle: 'HÉROS DU PORTAIL',
    heroKicker: 'Une variante de',
    heroSubTag: 'Ludo & Petits Chevaux',
    subtitle: 'Traversez les portails, maîtrisez les modes D&D et basculez entre 2D et 3D à tout moment.',
    startPlaying: 'Commencer à Jouer',
    installOn: 'Installer sur',
    appInstalled: 'App Installée ✓',
    tabHome: 'Accueil',
    tabOnline: 'En ligne',
    tabTv: 'TV & Télécommande',
    tabSettings: 'Paramètres',
    back: '← Retour',
    menu: '← Menu',
    exit: '← Quitter',
    players: 'Joueurs',
    pawnsPerPlayer: 'Pions par Joueur',
    modes: 'Modes de Jeu Combinables',
    modeEpic: 'Épique (Capacités D&D)',
    modeCodicia: 'Cupidité (+$ / -$)',
    modeDominacion: 'Domination (Captures)',
    modeProgreso: 'Progrès (3 Niveaux)',
    playersBotsAbilities: 'Joueurs, Bots et Capacités',
    usesLabel: 'Usages :',
    beginMatch: 'Lancer la Partie',
    startMatch: 'Démarrer',
    board: '🎨 Plateau',
    view3d: '🧊 Vue 3D',
    view2d: '🗺️ Vue 2D',
    rules: 'Règles',
    rollDice: 'Lancer le Dé',
    currentTurn: 'Tour Actuel',
    endTurn: 'Fin du Tour',
    settingsTitle: 'Paramètres',
    language: 'Langue',
    languageSub: "Changer la langue de toute l'application",
    rulesGrimoire: 'Grimoire des Règles',
    closeGrimoire: 'Fermer le Grimoire',
    createOnline: 'Créer une Salle',
    joinBoard: 'Rejoindre',
    connectRemote: 'Connecter',
    wiiPointer: 'Baguette Magique',
    scepterMode: 'Sceptre Tactile',
    wiiClick: 'Click',
    wiiRecenter: 'Recentrer',
    rollShort: 'LANCER',
    championKicker: '✦ CHAMPION DU PORTAIL ✦',
    winsExcl: 'GAGNE',
    shareVictory: '📤 Partager la Victoire',
    copiedShare: '✓ Copié !',
    playAgain: 'Rejouer',
    human: 'Humain',
    bot: 'Automate',
    local: 'LOCAL',
    room: 'SALLE',
  },
  de: {
    appTitle: 'Helden des Portals - Mensch ärgere Dich nicht',
    heroTitle: 'HELDEN DES PORTALS',
    heroKicker: 'Eine Variante von',
    heroSubTag: 'Mensch ärgere Dich nicht & Ludo',
    subtitle: 'Durchquere Portale, meistere D&D-Modi und wechsle jederzeit zwischen 2D und 3D.',
    startPlaying: 'Spiel Starten',
    installOn: 'Installieren auf',
    appInstalled: 'App Installiert ✓',
    tabHome: 'Start',
    tabOnline: 'Online',
    tabTv: 'TV & Remote',
    tabSettings: 'Einstellungen',
    back: '← Zurück',
    menu: '← Menü',
    exit: '← Verlassen',
    players: 'Spieler',
    pawnsPerPlayer: 'Figuren pro Spieler',
    modes: 'Kombinierbare Spielmodi',
    modeEpic: 'Episch (D&D-Fähigkeiten)',
    modeCodicia: 'Gier (+$ / -$)',
    modeDominacion: 'Dominanz (Schläge)',
    modeProgreso: 'Fortschritt (3 Stufen)',
    playersBotsAbilities: 'Spieler, Bots & Fähigkeiten',
    usesLabel: 'Nutzungen:',
    beginMatch: 'Partie Starten',
    startMatch: 'Starten',
    board: '🎨 Brett',
    view3d: '🧊 3D-Ansicht',
    view2d: '🗺️ 2D-Ansicht',
    rules: 'Regeln',
    rollDice: 'Würfeln',
    currentTurn: 'Aktueller Zug',
    endTurn: 'Zug Beenden',
    settingsTitle: 'Einstellungen',
    language: 'Sprache',
    languageSub: 'Sprache der gesamten App ändern',
    rulesGrimoire: 'Regelbuch',
    closeGrimoire: 'Schließen',
    createOnline: 'Raum Erstellen',
    joinBoard: 'Beitreten',
    connectRemote: 'Verbinden',
    wiiPointer: 'Zauberstab',
    scepterMode: 'Touch-Zepter',
    wiiClick: 'Click',
    wiiRecenter: 'Zentrieren',
    rollShort: 'WÜRFELN',
    championKicker: '✦ CHAMPION DES PORTALS ✦',
    winsExcl: 'GEWINNT',
    shareVictory: '📤 Sieg Teilen',
    copiedShare: '✓ Kopiert!',
    playAgain: 'Nochmal Spielen',
    human: 'Mensch',
    bot: 'Automat',
    local: 'LOKAL',
    room: 'RAUM',
  },
  it: {
    appTitle: 'Eroi del Portale - Ludo',
    heroTitle: 'EROI DEL PORTALE',
    heroKicker: 'Una variante di',
    heroSubTag: 'Ludo e Non t’arrabbiare',
    subtitle: 'Attraversa i portali, padroneggia le modalità D&D e passa da 2D a 3D in ogni momento.',
    startPlaying: 'Inizia a Giocare',
    installOn: 'Installa su',
    appInstalled: 'App Installata ✓',
    tabHome: 'Home',
    tabOnline: 'Online',
    tabTv: 'TV & Telecomando',
    tabSettings: 'Impostazioni',
    back: '← Indietro',
    menu: '← Menu',
    exit: '← Esci',
    players: 'Giocatori',
    pawnsPerPlayer: 'Pedine per Giocatore',
    modes: 'Modalità di Gioco',
    playersBotsAbilities: 'Giocatori, Bot e Abilità',
    usesLabel: 'Usi:',
    beginMatch: 'Inizia Partita',
    startMatch: 'Avvia Partita',
    board: '🎨 Plancia',
    view3d: '🧊 Vista 3D',
    view2d: '🗺️ Vista 2D',
    rules: 'Regole',
    rollDice: 'Tira il Dado',
    currentTurn: 'Turno Attuale',
    endTurn: 'Fine Turno',
    settingsTitle: 'Impostazioni',
    language: 'Lingua',
    languageSub: "Cambia la lingua dell'intera app",
    rulesGrimoire: 'Grimorio delle Regole',
    closeGrimoire: 'Chiudi',
    createOnline: 'Crea Stanza Online',
    joinBoard: 'Entra',
    connectRemote: 'Connetti',
    wiiPointer: 'Bacchetta Magica',
    scepterMode: 'Scettro Touch',
    wiiClick: 'Click',
    wiiRecenter: 'Centra',
    rollShort: 'TIRA',
    championKicker: '✦ CAMPIONE DEL PORTALE ✦',
    winsExcl: 'VINCE',
    shareVictory: '📤 Condividi Vittoria',
    copiedShare: '✓ Copiato!',
    playAgain: 'Gioca Ancora',
    human: 'Umano',
    bot: 'Automa',
    local: 'LOCALE',
    room: 'STANZA',
  },
  ja: {
    appTitle: 'ポータルヒーローズ - ルドー',
    heroTitle: 'ポータルヒーローズ',
    heroKicker: '新感覚ボードゲーム',
    heroSubTag: 'ルドー ＆ パーチージ',
    subtitle: 'ポータルを越え、D&D風モードを制覇し、2Dと3Dをいつでも瞬時に切り替えよう。',
    startPlaying: 'プレイ開始',
    installOn: 'インストール:',
    appInstalled: 'インストール済み ✓',
    tabHome: 'ホーム',
    tabOnline: 'オンライン',
    tabTv: 'TV＆リモコン',
    tabSettings: '設定',
    back: '← 戻る',
    menu: '← メニュー',
    exit: '← 退出',
    players: 'プレイヤー数',
    pawnsPerPlayer: 'コマ数',
    modes: 'ゲームモード',
    playersBotsAbilities: 'プレイヤー・Bot・スキル',
    usesLabel: '回数:',
    beginMatch: 'ゲーム開始',
    startMatch: '対戦開始',
    board: '🎨 ボード',
    view3d: '🧊 3D表示',
    view2d: '🗺️ 2D表示',
    rules: 'ルール',
    rollDice: 'サイコロを振る',
    currentTurn: '現在のターン',
    endTurn: 'ターン終了',
    settingsTitle: '設定',
    language: '言語',
    languageSub: 'アプリ全体の言語を変更します',
    rulesGrimoire: 'ルール魔導書',
    closeGrimoire: '閉じる',
    createOnline: 'ルーム作成',
    joinBoard: '参加する',
    connectRemote: 'リモコン接続',
    wiiPointer: '魔法の杖',
    scepterMode: 'タッチセプター',
    wiiClick: 'Click',
    wiiRecenter: '中央リセット',
    rollShort: '振る',
    championKicker: '✦ ポータルの覇者 ✦',
    winsExcl: 'の勝利',
    shareVictory: '📤 勝利をシェア',
    copiedShare: '✓ コピーしました！',
    playAgain: 'もう一度遊ぶ',
    human: '人間',
    bot: 'オートマタ',
    local: 'ローカル',
    room: 'ルーム',
  },
  ko: {
    appTitle: '포털 히어로즈 - 루도',
    heroTitle: '포털 히어로즈',
    heroKicker: '새로운 보드게임',
    heroSubTag: '루도 & 파치시',
    subtitle: '포털을 넘고 D&D 모드를 지배하며 2D와 3D를 언제든 전환하세요.',
    startPlaying: '플레이 시작',
    installOn: '설치:',
    appInstalled: '설치됨 ✓',
    tabHome: '홈',
    tabOnline: '온라인',
    tabTv: 'TV & 리모컨',
    tabSettings: '설정',
    back: '← 뒤로',
    menu: '← 메뉴',
    exit: '← 나가기',
    players: '플레이어',
    pawnsPerPlayer: '말 개수',
    modes: '게임 모드',
    playersBotsAbilities: '플레이어, 봇 & 스킬',
    usesLabel: '횟수:',
    beginMatch: '게임 시작',
    startMatch: '매치 시작',
    board: '🎨 보드',
    view3d: '🧊 3D 보기',
    view2d: '🗺️ 2D 보기',
    rules: '규칙',
    rollDice: '주사위 굴리기',
    currentTurn: '현재 턴',
    endTurn: '턴 종료',
    settingsTitle: '설정',
    language: '언어',
    languageSub: '앱 전체 언어를 변경합니다',
    rulesGrimoire: '규칙 마도서',
    closeGrimoire: '닫기',
    createOnline: '방 만들기',
    joinBoard: '참가하기',
    connectRemote: '리모컨 연결',
    wiiPointer: '마법 지팡이',
    scepterMode: '터치 셉터',
    wiiClick: 'Click',
    wiiRecenter: '중앙 맞춤',
    rollShort: '굴리기',
    championKicker: '✦ 포털의 챔피언 ✦',
    winsExcl: '승리',
    shareVictory: '📤 승리 공유',
    copiedShare: '✓ 복사됨!',
    playAgain: '다시 플레이',
    human: '유저',
    bot: '오토마타',
    local: '로컬',
    room: '방',
  },
  zh: {
    appTitle: '传送门英雄 - 飞行棋',
    heroTitle: '传送门英雄',
    heroKicker: '经典桌游新演绎',
    heroSubTag: '飞行棋 & 帕奇西',
    subtitle: '穿越传送门，体验D&D灵感模式，随时切换2D与3D棋盘。',
    startPlaying: '开始游戏',
    installOn: '安装到',
    appInstalled: '已安装 ✓',
    tabHome: '首页',
    tabOnline: '联机',
    tabTv: '电视与遥控',
    tabSettings: '设置',
    back: '← 返回',
    menu: '← 菜单',
    exit: '← 退出',
    players: '玩家人数',
    pawnsPerPlayer: '每人棋子数',
    modes: '组合游戏模式',
    playersBotsAbilities: '玩家、机器人与技能',
    usesLabel: '次数:',
    beginMatch: '开始对局',
    startMatch: '开始游戏',
    board: '🎨 棋盘',
    view3d: '🧊 3D视图',
    view2d: '🗺️ 2D视图',
    rules: '规则',
    rollDice: '掷骰子',
    currentTurn: '当前回合',
    endTurn: '结束回合',
    settingsTitle: '设置',
    language: '语言',
    languageSub: '切换整个应用的语言',
    rulesGrimoire: '规则魔典',
    closeGrimoire: '关闭',
    createOnline: '创建房间',
    joinBoard: '加入棋盘',
    connectRemote: '连接遥控',
    wiiPointer: '魔法棒',
    scepterMode: '触控权杖',
    wiiClick: 'Click',
    wiiRecenter: '重置中心',
    rollShort: '掷骰',
    championKicker: '✦ 传送门冠军 ✦',
    winsExcl: '获胜',
    shareVictory: '📤 分享胜利',
    copiedShare: '✓ 已复制！',
    playAgain: '再来一局',
    human: '玩家',
    bot: '机器人',
    local: '本地',
    room: '房间',
  },
  ru: {
    appTitle: 'Герои Портала - Лудо',
    heroTitle: 'ГЕРОИ ПОРТАЛА',
    heroKicker: 'Вариация игры',
    heroSubTag: 'Лудо и Парчис',
    subtitle: 'Проходите порталы, осваивайте режимы D&D и переключайтесь между 2D и 3D в любой момент.',
    startPlaying: 'Начать Игру',
    installOn: 'Установить на',
    appInstalled: 'Установлено ✓',
    tabHome: 'Главная',
    tabOnline: 'Онлайн',
    tabTv: 'ТВ и Пульт',
    tabSettings: 'Настройки',
    back: '← Назад',
    menu: '← Меню',
    exit: '← Выйти',
    players: 'Игроки',
    pawnsPerPlayer: 'Фишек у игрока',
    modes: 'Режимы Игры',
    playersBotsAbilities: 'Игроки, Боты и Навыки',
    usesLabel: 'Заряды:',
    beginMatch: 'Начать Матч',
    startMatch: 'Старт',
    board: '🎨 Доска',
    view3d: '🧊 3D Вид',
    view2d: '🗺️ 2D Вид',
    rules: 'Правила',
    rollDice: 'Бросить Кубик',
    currentTurn: 'Текущий Ход',
    endTurn: 'Завершить Ход',
    settingsTitle: 'Настройки',
    language: 'Язык',
    languageSub: 'Сменить язык всего приложения',
    rulesGrimoire: 'Гримуар Правил',
    closeGrimoire: 'Закрыть',
    createOnline: 'Создать Комнату',
    joinBoard: 'Войти',
    connectRemote: 'Подключить Пульт',
    wiiPointer: 'Волшебная Палочка',
    scepterMode: 'Сенсорный Скипетр',
    wiiClick: 'Click',
    wiiRecenter: 'Центрировать',
    rollShort: 'БРОСОК',
    championKicker: '✦ ЧЕМПИОН ПОРТАЛА ✦',
    winsExcl: 'ПОБЕДИЛ',
    shareVictory: '📤 Поделиться Победой',
    copiedShare: '✓ Скопировано!',
    playAgain: 'Играть Снова',
    human: 'Игрок',
    bot: 'Бот',
    local: 'ЛОКАЛЬНО',
    room: 'КОМНАТА',
  },
};

const LANG_KEY = 'nte2_lang';
let currentLang = 'es';
try {
  const saved = localStorage.getItem(LANG_KEY);
  if (saved && DICT[saved]) currentLang = saved;
} catch {}

export function getLang() {
  return currentLang;
}

export function setLang(code) {
  if (!DICT[code]) return;
  currentLang = code;
  try {
    localStorage.setItem(LANG_KEY, code);
  } catch {}
}

export function getLangMeta() {
  return LANGUAGES.find((l) => l.code === currentLang) || LANGUAGES[0];
}

// Para idiomas distintos al español, usa inglés como fallback antes que español
export function t(key) {
  if (DICT[currentLang]?.[key] !== undefined) return DICT[currentLang][key];
  if (currentLang !== 'es' && DICT.en?.[key] !== undefined) return DICT.en[key];
  return DICT.es[key] || key;
}

export function getRulesBodyHTML(abilitiesRows, activeState = null) {
  const isEs = currentLang === 'es';
  const m = activeState?.modes || null;
  const showEpic = !m || m.epic;
  const showCodicia = !m || m.codicia;
  const showDom = !m || m.dominacion;
  const showProg = !m || m.progreso;
  const domTarget = activeState?.dominacionTarget || 11;
  const pawnVal = activeState?.pawnValue || 5;

  const activeNames = m
    ? [
        m.epic ? (isEs ? '⚔️ Épico' : '⚔️ Epic') : null,
        m.codicia ? (isEs ? `💰 Codicia ($${pawnVal})` : `💰 Greed ($${pawnVal})`) : null,
        m.dominacion ? (isEs ? `🔥 Dominación (${domTarget})` : `🔥 Domination (${domTarget})`) : null,
        m.progreso ? (isEs ? '📈 Progreso' : '📈 Progress') : null,
      ].filter(Boolean)
    : [];

  const activeBanner = m
    ? `<div style="padding:10px 12px;border-radius:12px;background:rgba(241,196,15,0.1);border:1px solid rgba(241,196,15,0.35);margin-bottom:4px;">
        <div style="font-size:0.75rem;text-transform:uppercase;letter-spacing:0.08em;color:var(--brand-gold-light);font-weight:700;margin-bottom:6px;">
          ${isEs ? 'Modos activos en esta partida' : 'Active modes in this match'}
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;">
          ${
            activeNames.length
              ? activeNames.map((n) => `<span class="tag-badge">${n}</span>`).join('')
              : `<span class="tag-badge">${isEs ? '🎲 Clásico' : '🎲 Classic'}</span>`
          }
        </div>
        ${
          activeNames.length > 1
            ? `<p style="font-size:0.8rem;margin-top:6px;color:var(--label-secondary);">
                ${
                  isEs
                    ? `<strong>Combinación activa:</strong> todas las reglas de ${activeNames.join(' + ')} aplican simultáneamente en esta partida.`
                    : `<strong>Active combination:</strong> all rules from ${activeNames.join(' + ')} apply simultaneously in this match.`
                }
              </p>`
            : ''
        }
      </div>`
    : '';

  if (isEs) {
    const modeItems = [
      showEpic
        ? `<li><strong>⚔️ Épico:</strong> cada jugador elige una de las 6 habilidades D&D (con usos personalizables):<br/><ul style="padding-left:16px;margin-top:4px;">${abilitiesRows}</ul></li>`
        : '',
      showCodicia
        ? `<li><strong>💰 Codicia:</strong> cada captura suma <code>+$${pawnVal}</code> al atacante y resta <code>-$${pawnVal}</code> a la víctima. Al ganar, el <em>Banquete del Ganador</em> captura todas las fichas enemigas activas en el tablero.</li>`
        : '',
      showDom
        ? `<li><strong>🔥 Dominación:</strong> gana instantáneamente quien alcance <strong>${domTarget} capturas</strong>${!m ? ' (o la meta personalizada de 1 a 50)' : ''}.</li>`
        : '',
      showProg
        ? `<li><strong>📈 Progreso (Dinámico):</strong> depende de tu <strong>ficha líder activa en el tablero</strong>: <strong>Nv.1 (≥25%)</strong> sacar con 5 • <strong>Nv.2 (≥50%)</strong> Escudo Arcano • <strong>Nv.3 (≥75%)</strong> sin rebote. Si te la comen o corona la meta, se recalcula.</li>`
        : '',
    ]
      .filter(Boolean)
      .join('');

    return `
      ${activeBanner}
      <div>
        <h4 class="font-display" style="color:var(--label-primary);margin-bottom:4px;">1. Objetivo y Condición de Victoria</h4>
        <p>Sé el primer invocador en llevar todas tus fichas desde tu base hasta la <strong>Meta Final</strong> en el centro del tablero${showDom ? ` (o alcanza <strong>${domTarget} capturas</strong> en Modo Dominación)` : ''}. El orden de inicio se sortea automáticamente.</p>
      </div>
      <div>
        <h4 class="font-display" style="color:var(--label-primary);margin-bottom:4px;">2. Salida, Turnos Extra y Barricadas</h4>
        <ul style="padding-left:18px;display:flex;flex-direction:column;gap:4px;">
          <li><strong>Salir de Base:</strong> necesitas sacar <strong>1 o 6</strong>${showEpic ? ' (también <strong>3</strong> con <em>Invocador Maestro</em>)' : ''}${showProg ? ' (o <strong>5</strong> con <em>Progreso Nv.1</em>)' : ''}.</li>
          <li><strong>Turno Extra:</strong> obtienes un turno extra al sacar <strong>6</strong> o al <strong>capturar</strong> una ficha enemiga.</li>
          <li><strong>Penalización Triple 6:</strong> si sacas tres 6 seguidos, tu última ficha movida regresa a la base y vuelves a tirar.</li>
          <li><strong>Barricada (3 fichas tapan):</strong> 3 fichas en una misma casilla forman una barricada infranqueable que bloquea el paso.</li>
        </ul>
      </div>
      <div>
        <h4 class="font-display" style="color:var(--label-primary);margin-bottom:4px;">3. Capturas y Casillas Seguras</h4>
        <ul style="padding-left:18px;display:flex;flex-direction:column;gap:4px;">
          <li>Si caes en una casilla ocupada por <strong>1 ficha enemiga</strong> (o sacas una ficha de base sobre un enemigo en tu salida), la comes y regresa a su base (+1 turno extra).</li>
          <li><strong>Casillas Seguras:</strong> no puedes capturar enemigos que estén en su propia <em>casilla de inicio (★)</em> o en su <em>casilla de entrada a la meta (◆)</em>.</li>
        </ul>
      </div>
      <div>
        <h4 class="font-display" style="color:var(--label-primary);margin-bottom:4px;">4. Portales y el Nexo Central</h4>
        <ul style="padding-left:18px;display:flex;flex-direction:column;gap:4px;">
          <li>Para entrar a un portal necesitas estar sobre él y sacar <strong>1 o 6</strong>${showEpic ? ' (o usar <em>El Loco de los Portales</em>)' : ''}.</li>
          <li>Tu ficha viaja al <strong>Nexo Central</strong> (máximo 3 fichas; si hay 1 enemigo dentro, puedes comerlo).</li>
          <li>En un turno posterior, con <strong>1 o 6</strong>, sales por el <strong>portal vinculado</strong> al otro lado del tablero.</li>
        </ul>
      </div>
      <div>
        <h4 class="font-display" style="color:var(--label-primary);margin-bottom:4px;">5. Camino Final y Rebote</h4>
        <p>Al llegar o pasar por tu casilla de entrada (◆) puedes elegir entrar a tu camino final de 5 casillas o seguir dando la vuelta. Debes llegar con el <strong>número exacto</strong>; si te pasas, <strong>rebotas</strong>.</p>
      </div>
      <div>
        <h4 class="font-display" style="color:var(--label-primary);margin-bottom:4px;">6. ${m ? 'Modos Activos en esta Partida' : 'Modos de Juego Combinables'}</h4>
        ${
          modeItems
            ? `<ul style="padding-left:18px;display:flex;flex-direction:column;gap:5px;">${modeItems}</ul>`
            : `<p>Partida en <strong>Modo Clásico</strong>: aplican únicamente las reglas generales y los portales dimensionales.</p>`
        }
      </div>
    `;
  }

  // English & international version
  const modeItemsEn = [
    showEpic
      ? `<li><strong>⚔️ Epic:</strong> each player picks 1 of 6 D&D-inspired abilities (with customizable charge counts):<br/><ul style="padding-left:16px;margin-top:4px;">${abilitiesRows}</ul></li>`
      : '',
    showCodicia
      ? `<li><strong>💰 Greed:</strong> each capture adds <code>+$${pawnVal}</code> to the attacker and subtracts <code>-$${pawnVal}</code> from the victim. On victory, <em>Winner's Feast</em> captures all active enemy pawns on the board.</li>`
      : '',
    showDom
      ? `<li><strong>🔥 Domination:</strong> first player to reach <strong>${domTarget} captures</strong>${!m ? ' (or your custom target 1–50)' : ''} wins immediately.</li>`
      : '',
    showProg
      ? `<li><strong>📈 Progress (Dynamic):</strong> based on your <strong>leading active pawn on the board</strong>: <strong>Lv.1 (≥25%)</strong> summon on 5 • <strong>Lv.2 (≥50%)</strong> Arcane Shield • <strong>Lv.3 (≥75%)</strong> no bounce at goal. Recalculates if captured or finished.</li>`
      : '',
  ]
    .filter(Boolean)
    .join('');

  return `
    ${activeBanner}
    <div>
      <h4 class="font-display" style="color:var(--label-primary);margin-bottom:4px;">1. Goal & Win Condition</h4>
      <p>Be the first summoner to bring all of your pawns from your base into the <strong>Final Goal</strong> at the center of the board${showDom ? ` (or reach <strong>${domTarget} captures</strong> in Domination Mode)` : ''}. Turn order is randomized automatically.</p>
    </div>
    <div>
      <h4 class="font-display" style="color:var(--label-primary);margin-bottom:4px;">2. Summoning, Extra Turns & Barricades</h4>
      <ul style="padding-left:18px;display:flex;flex-direction:column;gap:4px;">
        <li><strong>Leave Base:</strong> roll a <strong>1 or 6</strong>${showEpic ? ' (also <strong>3</strong> with <em>Master Summoner</em>)' : ''}${showProg ? ' (or <strong>5</strong> with <em>Progress Lv.1</em>)' : ''}.</li>
        <li><strong>Extra Turn:</strong> earned when rolling a <strong>6</strong> or <strong>capturing</strong> an enemy pawn.</li>
        <li><strong>Triple-6 Penalty:</strong> rolling three 6s in a row sends your last moved pawn back to base and grants a new roll.</li>
        <li><strong>Barricade (3 pawns block):</strong> 3 pawns on the same square form an impassable barricade.</li>
      </ul>
    </div>
    <div>
      <h4 class="font-display" style="color:var(--label-primary);margin-bottom:4px;">3. Captures & Safe Squares</h4>
      <ul style="padding-left:18px;display:flex;flex-direction:column;gap:4px;">
        <li>Landing on a square occupied by <strong>1 enemy pawn</strong> (or summoning onto an enemy on your start square) captures it (+1 extra turn).</li>
        <li><strong>Safe Squares:</strong> enemies cannot be captured on their own <em>Start square (★)</em> or <em>Goal Entry square (◆)</em>.</li>
      </ul>
    </div>
    <div>
      <h4 class="font-display" style="color:var(--label-primary);margin-bottom:4px;">4. Dimensional Portals & Central Nexus</h4>
      <ul style="padding-left:18px;display:flex;flex-direction:column;gap:4px;">
        <li>Stand on a portal and roll a <strong>1 or 6</strong>${showEpic ? ' (or use <em>Portal Madman</em>)' : ''} to enter the <strong>Central Nexus</strong>.</li>
        <li>The Nexus holds up to 3 pawns; if 1 enemy is inside, you can capture them.</li>
        <li>On a later turn, roll <strong>1 or 6</strong> to exit through the <strong>linked portal</strong> across the board.</li>
      </ul>
    </div>
    <div>
      <h4 class="font-display" style="color:var(--label-primary);margin-bottom:4px;">5. Final Path & Bounce</h4>
      <p>When landing on or passing your entry square (◆), you may choose to enter your 5-square home stretch or keep circling the board. You need an <strong>exact roll</strong> to finish; overshooting causes a <strong>bounce</strong>.</p>
    </div>
    <div>
      <h4 class="font-display" style="color:var(--label-primary);margin-bottom:4px;">6. ${m ? 'Active Modes in this Match' : 'Combinable Game Modes'}</h4>
      ${
        modeItemsEn
          ? `<ul style="padding-left:18px;display:flex;flex-direction:column;gap:5px;">${modeItemsEn}</ul>`
          : `<p><strong>Classic Mode</strong>: only core rules and dimensional portals apply.</p>`
      }
    </div>
  `;
}


// --- TRADUCCIÓN DINÁMICA DE COLORES, HABILIDADES Y MENSAJES DEL MOTOR ---
const COLOR_NAMES = {
  es: { morado: 'Morado', azul: 'Azul', verde: 'Verde', amarillo: 'Amarillo' },
  en: { morado: 'Purple', azul: 'Blue', verde: 'Green', amarillo: 'Yellow' },
  pt: { morado: 'Roxo', azul: 'Azul', verde: 'Verde', amarillo: 'Amarelo' },
  fr: { morado: 'Violet', azul: 'Bleu', verde: 'Vert', amarillo: 'Jaune' },
  de: { morado: 'Lila', azul: 'Blau', verde: 'Grün', amarillo: 'Gelb' },
  it: { morado: 'Viola', azul: 'Blu', verde: 'Verde', amarillo: 'Giallo' },
  ja: { morado: 'パープル', azul: 'ブルー', verde: 'グリーン', amarillo: 'イエロー' },
  ko: { morado: '보라', azul: '파랑', verde: '초록', amarillo: '노랑' },
  zh: { morado: '紫色', azul: '蓝色', verde: '绿色', amarillo: '黄色' },
  ru: { morado: 'Фиолетовый', azul: 'Синий', verde: 'Зелёный', amarillo: 'Жёлтый' },
};

const ABILITY_NAMES = {
  es: {
    'Velocidad +1': 'Velocidad +1',
    'Escudo de Energía': 'Escudo de Energía',
    'El Loco de los Portales': 'El Loco de los Portales',
    'Invocador Maestro': 'Invocador Maestro',
    'Lanzador de Ataques': 'Lanzador de Ataques',
    'Maestro Estratégico': 'Maestro Estratégico',
  },
  en: {
    'Velocidad +1': 'Speed +1',
    'Escudo de Energía': 'Energy Shield',
    'El Loco de los Portales': 'Portal Madman',
    'Invocador Maestro': 'Master Summoner',
    'Lanzador de Ataques': 'Attack Launcher',
    'Maestro Estratégico': 'Strategic Master',
  },
  pt: {
    'Velocidad +1': 'Velocidade +1',
    'Escudo de Energía': 'Escudo de Energia',
    'El Loco de los Portales': 'Louco dos Portais',
    'Invocador Maestro': 'Invocador Mestre',
    'Lanzador de Ataques': 'Lançador de Ataques',
    'Maestro Estratégico': 'Mestre Estratégico',
  },
  fr: {
    'Velocidad +1': 'Vitesse +1',
    'Escudo de Energía': 'Bouclier Énergétique',
    'El Loco de los Portales': 'Fou des Portails',
    'Invocador Maestro': 'Maître Invocateur',
    'Lanzador de Ataques': "Lanceur d'Attaques",
    'Maestro Estratégico': 'Maître Stratégique',
  },
  de: {
    'Velocidad +1': 'Tempo +1',
    'Escudo de Energía': 'Energieschild',
    'El Loco de los Portales': 'Portal-Narr',
    'Invocador Maestro': 'Meisterbeschwörer',
    'Lanzador de Ataques': 'Angriffswerfer',
    'Maestro Estratégico': 'Strategiemeister',
  },
};

export function tColor(colorKey) {
  const dict = COLOR_NAMES[currentLang] || COLOR_NAMES.en;
  return dict[colorKey] || COLOR_NAMES.es[colorKey] || colorKey;
}

export function tPlayerName(rawName, colorKey) {
  if (!rawName) return tColor(colorKey);
  const lower = String(rawName).trim().toLowerCase();
  if (lower === colorKey) return tColor(colorKey);
  if (lower === `bot ${colorKey}`) return `${t('bot')} ${tColor(colorKey)}`;
  return rawName;
}

export function tAbilityName(name) {
  if (!name) return '';
  if (ABILITY_NAMES[currentLang]?.[name]) return ABILITY_NAMES[currentLang][name];
  if (currentLang !== 'es' && ABILITY_NAMES.en?.[name]) return ABILITY_NAMES.en[name];
  return name;
}

export function tGameMsg(msg) {
  if (!msg || currentLang === 'es') return msg || { main: '', sub: '' };
  let main = String(msg.main || '');
  let sub = String(msg.sub || '');

  // Reemplazar nombres de colores predeterminados dentro de los mensajes del motor
  for (const c of ['morado', 'azul', 'verde', 'amarillo']) {
    const cap = c.charAt(0).toUpperCase() + c.slice(1);
    const translated = tColor(c);
    main = main.replaceAll(`Bot ${c}`, `${t('bot')} ${translated}`).replaceAll(cap, translated);
    sub = sub.replaceAll(`Bot ${c}`, `${t('bot')} ${translated}`).replaceAll(cap, translated);
  }

  // Frases principales del motor
  main = main
    .replace(/^¡Turno extra para (.+)!$/, 'Extra turn for $1!')
    .replace(/^¡Turno de (.+)!$/, "$1's Turn!")
    .replace(/^Turno de (.+)$/, "$1's Turn")
    .replace('Sin movimientos', 'No moves available')
    .replace('¡Triple 6!', 'Triple 6!')
    .replace('💥 ¡Te comí!', '💥 Captured!')
    .replace('🏆 ¡A la Meta!', '🏆 Goal Reached!')
    .replace('🌀 ¡Al Nexo Central!', '🌀 Into the Nexus!')
    .replace('🌀 ¡Salida del Nexo!', '🌀 Nexus Exit!')
    .replace('🛡️ ¡Escudo de Energía!', '🛡️ Energy Shield!')
    .replace('🛡️ ¡Bloqueado!', '🛡️ Blocked!')
    .replace('🛡️ Escudo Activado', '🛡️ Shield Active');

  sub = sub
    .replace('Tira el dado para comenzar', 'Roll the dice to begin')
    .replace('Lanza el dado', 'Roll the dice')
    .replace('no puede mover', 'cannot move')
    .replace('Tu última ficha regresa a la base. Tira de nuevo.', 'Last moved pawn returns to base. Roll again.')
    .replace('capturó a', 'captured')
    .replace('coronó una ficha', 'finished a pawn')
    .replace('entró al portal', 'entered the portal')
    .replace('cruzó el portal', 'crossed the portal')
    .replace('evitó la captura', 'blocked the capture');

  return { ...msg, main, sub };
}
