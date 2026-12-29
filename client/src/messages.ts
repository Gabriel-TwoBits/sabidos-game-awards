/**
 * Every string a visitor reads, per language. pt-BR is the reference: its
 * shape is the Messages type, so a key missing in English fails the typecheck.
 */

import { type CategoryId, MAX_CANDIDATES, RATING_MAX } from "../../shared/awardList.ts"

/** The show's name, the same in every language. */
export const SHOW_NAME = "Sabidos Game Awards"

interface CategoryNames {
  label: string
  /** For the card, where every cell is narrow. */
  shortLabel: string
}

/** IGDB's genre names in pt-BR; names missing here read the same in Portuguese. */
const GENRES_PT_BR: Record<string, string> = {
  Fighting: "Luta",
  Shooter: "Tiro",
  Music: "Música",
  Platform: "Plataforma",
  Puzzle: "Quebra-cabeça",
  Racing: "Corrida",
  "Real Time Strategy (RTS)": "Estratégia em tempo real",
  "Role-playing (RPG)": "RPG",
  Simulator: "Simulação",
  Sport: "Esporte",
  Strategy: "Estratégia",
  "Turn-based strategy (TBS)": "Estratégia por turnos",
  Tactical: "Tático",
  "Hack and slash/Beat 'em up": "Hack and slash",
  "Quiz/Trivia": "Quiz",
  Adventure: "Aventura",
  "Visual Novel": "Visual novel",
  "Card & Board Game": "Cartas e tabuleiro",
}

const ptBR = {
  languageName: "Português",
  languageSwitch: "Idioma",

  categories: {
    goty: { label: "Jogo do Ano", shortLabel: "Jogo do Ano" },
    soundtrack: { label: "Melhor Trilha Sonora", shortLabel: "Trilha Sonora" },
    art: { label: "Melhor Direção de Arte", shortLabel: "Direção de Arte" },
    gameplay: { label: "Melhor Jogabilidade", shortLabel: "Jogabilidade" },
    narrative: { label: "Melhor Narrativa", shortLabel: "Narrativa" },
    retro: { label: "Melhor Retro", shortLabel: "Retro" },
    surprise: { label: "Melhor Surpresa", shortLabel: "Surpresa" },
    value: { label: "Melhor Custo-Benefício", shortLabel: "Custo-Benefício" },
    hero: { label: "Melhor Herói", shortLabel: "Herói" },
    villain: { label: "Melhor Vilão", shortLabel: "Vilão" },
  } satisfies Record<CategoryId, CategoryNames>,
  genre: (name: string): string => GENRES_PT_BR[name] ?? name,

  common: {
    loading: "Carregando…",
    back: "Voltar",
    backToYear: (year: number) => `Voltar para ${year}`,
    change: "Trocar",
    close: "Fechar",
    noWinner: "Sem vencedor",
    seeThisYear: "Ver as listas deste ano",
    pageNotFound: "Página não encontrada",
    ownedBy: (name: string) => `de ${name}`,
    ownedBySomeone: "de alguém",
    showTitle: (year: number) => `${SHOW_NAME} ${year}`,
  },

  errors: {
    generic: "Algo deu errado. Recarregue a página e tente de novo.",
    wrongPassword: "Senha do grupo incorreta.",
    tooManyAttempts: "Muitas senhas erradas. Espere alguns minutos e tente de novo.",
    wrongEditKey: "Essa chave de edição não abre nenhuma lista. Confira se digitou igual.",
    notFound: "Essa lista não existe ou foi apagada.",
    invalidAwardList: (detail: string | null) => `O servidor recusou a lista: ${detail ?? "algum campo está inválido"}.`,
    yearFull: "Esse ano já chegou ao limite de listas do site.",
    igdbUnavailable: "A busca de jogos não respondeu. Tente de novo em alguns segundos.",
    igdbRateLimited: "Muitas buscas ao mesmo tempo. Espere um instante e digite de novo.",
    network: "Sem conexão com o servidor. Verifique sua internet.",
    unknown: "O servidor respondeu com um erro inesperado. Tente de novo.",
  },

  year: {
    lighting: "Acendendo as luzes…",
    failed: "As listas não carregaram",
    count: (count: number) => {
      if (count === 0) {
        return "Nenhuma lista ainda"
      }
      return count === 1 ? "1 lista" : `${count} listas`
    },
    previous: (year: number) => `Ano anterior, ${year}`,
    next: (year: number) => `Próximo ano, ${year}`,
    makeMine: (year: number) => `Montar minha lista de ${year}`,
    editMine: (year: number) => `Editar minha lista de ${year}`,
    haveKey: "Tenho uma chave de edição",
    hosts: "Nikola Tesla e Albert Einstein, os Sabidos, atrás do letreiro",
    empty: (year: number) => `O palco de ${year} está vazio. Monte a primeira lista e abra a noite.`,
    listsOf: (year: number) => `Listas de ${year}`,
    viewSwitch: "Como mostrar as listas",
    byPerson: "Por pessoa",
    byCategory: "Por categoria",
    noGoty: "Sem Jogo do Ano",
    nobodyPicked: "Ninguém escolheu um vencedor aqui ainda.",
    archivedTitle: "Suas listas arquivadas",
    archivedIntro: "Só você vê estas listas, neste navegador ou com a chave de edição.",
    otherYears: "Outros anos",
    otherYearsLabel: "Outros anos com listas",
  },

  choice: {
    watch: "Assistir à cerimônia",
    watchHint: "As categorias reveladas uma a uma, com envelope e tudo.",
    read: "Ver a lista",
    readHint: "Todos os vencedores numa página, com os detalhes de cada jogo.",
  },

  list: {
    share: "Compartilhar",
    watch: "Assistir à cerimônia",
    edit: "Editar lista",
    released: "Lançamento",
    developer: "Desenvolvimento",
    platforms: "Plataformas",
    genres: "Gêneros",
    rating: "Nota na IGDB",
    ratingValue: (rating: number) => `${rating} de ${RATING_MAX}`,
    from: (game: string) => `em ${game}`,
  },

  form: {
    titleNew: "Monte sua lista",
    titleEdit: "Editar sua lista",
    yourName: "Seu nome",
    year: "Ano",
    gameField: (category: string) => `${category}: jogo`,
    characterField: (category: string) => `${category}: personagem`,
    gamePlaceholder: "Digite o nome do jogo",
    characterPlaceholder: "Nome do personagem",
    searching: "Buscando…",
    noGames: (query: string) => `Nenhum jogo encontrado para “${query}”.`,
    loadingCharacters: "Carregando personagens…",
    charactersFailed: (reason: string) => `${reason} Você ainda pode digitar o nome.`,
    noCharacters: "A IGDB não lista personagens desse jogo. Digite o nome.",
    useTyped: (name: string) => `Usar “${name}”`,
    ratingShort: (rating: number) => `nota ${rating} na IGDB`,
    progress: (count: number, total: number) => `${count} de ${total}`,
    meter: (count: number, total: number) => `${count} de ${total} categorias preenchidas`,
    save: "Salvar lista",
    saving: "Salvando…",
    previewLabel: "Prévia do card",
    previewCaption: "O card vai ficando assim",
    needName: "Escreva seu nome para a lista ter dono.",
    needPick: "Escolha um jogo em pelo menos uma categoria.",
    missingCharacter: (categories: string) => `Falta escolher o personagem em ${categories}.`,
    loadingList: "Carregando a lista…",
    needKeyTitle: "Precisa da chave",
    needKeyBody: "Este navegador não tem a chave de edição dessa lista.",
    typeKey: "Digitar minha chave",
    savedTitle: "Lista salva",
    savedBody:
      "Esta é a chave de edição da sua lista. Este navegador já guardou, mas anote: é ela que deixa você editar de outro aparelho.",
    editKey: "Chave de edição",
    copyKey: "Copiar chave",
    keyCopied: "Chave copiada",
    seeList: "Ver minha lista",
  },

  manage: {
    archive: "Arquivar lista",
    unarchive: "Desarquivar lista",
    archivedNote: "Lista arquivada: só você consegue ver.",
    alreadyPublic: (year: number) => `Você já tem uma lista de ${year} aparecendo. Arquive ou exclua a outra antes.`,
    delete: "Excluir lista",
    deleteTitle: "Excluir esta lista?",
    deleteExplanation:
      "Ela some do site para todo mundo, inclusive para você, e não dá para desfazer. Para só esconder dos outros, arquive.",
    cancel: "Cancelar",
    confirmDelete: "Excluir de vez",
  },

  candidates: {
    title: "Candidatos",
    intro:
      "Os jogos que você zerou no ano. Todos concorrem em todas as categorias e aparecem primeiro na busca de cada uma.",
    count: (count: number) => (count === 1 ? "1 jogo" : `${count} jogos`),
    add: "Adicionar candidato",
    remove: (name: string) => `Tirar ${name} dos candidatos`,
    full: `Chegou ao limite de ${MAX_CANDIDATES} candidatos.`,
    fromSheet: "Colar da planilha",
    pasteLabel: "Jogos da planilha",
    pasteHint: "Na planilha, selecione os nomes dos jogos do ano na coluna de nomes, copie e cole aqui: um jogo por linha.",
    search: "Buscar na IGDB",
    cancel: "Cancelar",
    progress: (done: number, total: number) => `Buscando ${done} de ${total}…`,
    nothingPasted: "Cole pelo menos um jogo.",
    tooMany: (room: number) => `Cabem só mais ${room} candidatos. Cole menos jogos.`,
    notFound: "Sem resultado na IGDB. Clique num nome para buscar à mão:",
    dismiss: "Dispensar",
    sheetName: (name: string) => `Na planilha: ${name}`,
    tag: "Candidato",
    winner: "Premiado",
    listTitle: "Os candidatos",
    listIntro: (owner: string, year: number) =>
      `Os jogos que ${owner} zerou em ${year}, todos concorrendo em todas as categorias.`,
  },

  password: {
    title: "Senha do grupo",
    intro: "Para criar ou editar uma lista, digite a senha que circulou no grupo.",
    field: "Senha",
    checking: "Conferindo…",
    submit: "Continuar",
  },

  editKey: {
    title: "Editar minha lista",
    intro: "Digite a chave de edição que apareceu quando você salvou a lista.",
    field: "Chave de edição",
    looking: "Procurando…",
    submit: "Abrir lista",
  },

  forgetDevice: {
    open: "Esquecer este dispositivo",
    title: "Esquecer este dispositivo?",
    explanation:
      "Este navegador apaga a senha do grupo e as chaves de edição das listas que você criou ou abriu aqui. Para editar de novo, vai precisar digitar a senha e a chave, então anote suas chaves antes.",
    cancel: "Cancelar",
    confirm: "Esquecer",
  },

  share: {
    title: "Compartilhar",
    download: "Baixar imagem",
    copyLink: "Copiar link",
    linkCopied: "Link copiado",
    generating: "Gerando a imagem…",
    previewAlt: "Prévia da imagem do card",
    failed: "Não deu para gerar a imagem. Feche, espere as capas carregarem e tente de novo.",
  },

  card: {
    yearLabel: (year: number) => `Ano ${year}`,
  },

  ceremony: {
    loading: "Carregando a cerimônia…",
    exit: "Sair da cerimônia",
    openCurtains: "Abrir as cortinas",
    keyHint: "A seta para a direita também avança.",
    step: (position: number, total: number) => `${position} de ${total}`,
    announce: "E o vencedor é…",
    openEnvelope: "Abrir envelope",
    next: "Próxima categoria",
    toHeadline: "Para o Jogo do Ano",
    finish: "Encerrar a cerimônia",
    toCandidates: "Ver todos os candidatos",
    candidatesTitle: (year: number) => `Os candidatos de ${year}`,
    endTitle: "Fim da noite",
    thanks: (name: string) => `Obrigado, ${name}`,
    seeList: "Ver a lista",
    again: "Assistir de novo",
  },
}

export type Messages = typeof ptBR

const en: Messages = {
  languageName: "English",
  languageSwitch: "Language",

  categories: {
    goty: { label: "Game of the Year", shortLabel: "Game of the Year" },
    soundtrack: { label: "Best Soundtrack", shortLabel: "Soundtrack" },
    art: { label: "Best Art Direction", shortLabel: "Art Direction" },
    gameplay: { label: "Best Gameplay", shortLabel: "Gameplay" },
    narrative: { label: "Best Narrative", shortLabel: "Narrative" },
    retro: { label: "Best Retro Game", shortLabel: "Retro" },
    surprise: { label: "Best Surprise", shortLabel: "Surprise" },
    value: { label: "Best Value", shortLabel: "Value" },
    hero: { label: "Best Hero", shortLabel: "Hero" },
    villain: { label: "Best Villain", shortLabel: "Villain" },
  },
  genre: (name) => name,

  common: {
    loading: "Loading…",
    back: "Back",
    backToYear: (year) => `Back to ${year}`,
    change: "Change",
    close: "Close",
    noWinner: "No winner",
    seeThisYear: "See this year's lists",
    pageNotFound: "Page not found",
    ownedBy: (name) => `by ${name}`,
    ownedBySomeone: "by someone",
    showTitle: (year) => `${SHOW_NAME} ${year}`,
  },

  errors: {
    generic: "Something went wrong. Reload the page and try again.",
    wrongPassword: "Wrong group password.",
    tooManyAttempts: "Too many wrong passwords. Wait a few minutes and try again.",
    wrongEditKey: "That edit key opens no list. Check that it is typed exactly.",
    notFound: "This list does not exist or was deleted.",
    invalidAwardList: (detail) => `The server refused the list: ${detail ?? "a field is invalid"}.`,
    yearFull: "This year already has as many lists as the site holds.",
    igdbUnavailable: "The game search did not answer. Try again in a few seconds.",
    igdbRateLimited: "Too many searches at once. Wait a moment and type again.",
    network: "No connection to the server. Check your internet.",
    unknown: "The server answered with an unexpected error. Try again.",
  },

  year: {
    lighting: "Turning the lights on…",
    failed: "The lists did not load",
    count: (count) => {
      if (count === 0) {
        return "No lists yet"
      }
      return count === 1 ? "1 list" : `${count} lists`
    },
    previous: (year) => `Previous year, ${year}`,
    next: (year) => `Next year, ${year}`,
    makeMine: (year) => `Make my ${year} list`,
    editMine: (year) => `Edit my ${year} list`,
    haveKey: "I have an edit key",
    hosts: "Nikola Tesla and Albert Einstein, the Sabidos, behind the marquee",
    empty: (year) => `The ${year} stage is empty. Make the first list and open the night.`,
    listsOf: (year) => `${year} lists`,
    viewSwitch: "How to show the lists",
    byPerson: "By person",
    byCategory: "By category",
    noGoty: "No Game of the Year",
    nobodyPicked: "Nobody has picked a winner here yet.",
    archivedTitle: "Your archived lists",
    archivedIntro: "Only you see these lists, in this browser or with the edit key.",
    otherYears: "Other years",
    otherYearsLabel: "Other years with lists",
  },

  choice: {
    watch: "Watch the ceremony",
    watchHint: "Each category revealed one at a time, envelope and all.",
    read: "See the list",
    readHint: "Every winner on one page, with each game's details.",
  },

  list: {
    share: "Share",
    watch: "Watch the ceremony",
    edit: "Edit list",
    released: "Released",
    developer: "Developer",
    platforms: "Platforms",
    genres: "Genres",
    rating: "IGDB score",
    ratingValue: (rating) => `${rating} out of ${RATING_MAX}`,
    from: (game) => `from ${game}`,
  },

  form: {
    titleNew: "Make your list",
    titleEdit: "Edit your list",
    yourName: "Your name",
    year: "Year",
    gameField: (category) => `${category}: game`,
    characterField: (category) => `${category}: character`,
    gamePlaceholder: "Type the game's name",
    characterPlaceholder: "Character's name",
    searching: "Searching…",
    noGames: (query) => `No game found for “${query}”.`,
    loadingCharacters: "Loading characters…",
    charactersFailed: (reason) => `${reason} You can still type the name.`,
    noCharacters: "IGDB lists no characters for this game. Type the name.",
    useTyped: (name) => `Use “${name}”`,
    ratingShort: (rating) => `IGDB score ${rating}`,
    progress: (count, total) => `${count} of ${total}`,
    meter: (count, total) => `${count} of ${total} categories filled`,
    save: "Save list",
    saving: "Saving…",
    previewLabel: "Card preview",
    previewCaption: "Your card so far",
    needName: "Write your name so the list has an owner.",
    needPick: "Pick a game in at least one category.",
    missingCharacter: (categories) => `Pick the character in ${categories}.`,
    loadingList: "Loading the list…",
    needKeyTitle: "Edit key needed",
    needKeyBody: "This browser does not have the edit key for this list.",
    typeKey: "Enter my key",
    savedTitle: "List saved",
    savedBody:
      "This is your list's edit key. This browser has already kept it, but write it down: it lets you edit from another device.",
    editKey: "Edit key",
    copyKey: "Copy key",
    keyCopied: "Key copied",
    seeList: "See my list",
  },

  manage: {
    archive: "Archive list",
    unarchive: "Unarchive list",
    archivedNote: "Archived list: only you can see it.",
    alreadyPublic: (year) => `You already have a ${year} list showing. Archive or delete the other one first.`,
    delete: "Delete list",
    deleteTitle: "Delete this list?",
    deleteExplanation:
      "It leaves the site for everyone, you included, and cannot be undone. To only hide it from others, archive it.",
    cancel: "Cancel",
    confirmDelete: "Delete for good",
  },

  candidates: {
    title: "Candidates",
    intro: "The games you finished this year. Each one is up for every category and comes first in each category's search.",
    count: (count) => (count === 1 ? "1 game" : `${count} games`),
    add: "Add a candidate",
    remove: (name) => `Remove ${name} from the candidates`,
    full: `You reached the limit of ${MAX_CANDIDATES} candidates.`,
    fromSheet: "Paste from a spreadsheet",
    pasteLabel: "Games from the spreadsheet",
    pasteHint: "In the spreadsheet, select the year's games in the name column, copy them and paste here: one game per line.",
    search: "Search IGDB",
    cancel: "Cancel",
    progress: (done, total) => `Searching ${done} of ${total}…`,
    nothingPasted: "Paste at least one game.",
    tooMany: (room) => `Only ${room} more candidates fit. Paste fewer games.`,
    notFound: "No IGDB result. Click a name to search for it yourself:",
    dismiss: "Dismiss",
    sheetName: (name) => `In the spreadsheet: ${name}`,
    tag: "Candidate",
    winner: "Award winner",
    listTitle: "The candidates",
    listIntro: (owner, year) => `The games ${owner} finished in ${year}, each one up for every category.`,
  },

  password: {
    title: "Group password",
    intro: "To create or edit a list, type the password shared in the group.",
    field: "Password",
    checking: "Checking…",
    submit: "Continue",
  },

  editKey: {
    title: "Edit my list",
    intro: "Type the edit key you got when you saved the list.",
    field: "Edit key",
    looking: "Looking…",
    submit: "Open list",
  },

  forgetDevice: {
    open: "Forget this device",
    title: "Forget this device?",
    explanation:
      "This browser deletes the group password and the edit keys of the lists you created or opened here. To edit again you will need to type the password and the key, so write your keys down first.",
    cancel: "Cancel",
    confirm: "Forget",
  },

  share: {
    title: "Share",
    download: "Download image",
    copyLink: "Copy link",
    linkCopied: "Link copied",
    generating: "Making the image…",
    previewAlt: "Preview of the card image",
    failed: "The image could not be made. Close this, wait for the covers to load and try again.",
  },

  card: {
    yearLabel: (year) => `Year ${year}`,
  },

  ceremony: {
    loading: "Loading the ceremony…",
    exit: "Leave the ceremony",
    openCurtains: "Open the curtains",
    keyHint: "The right arrow key also moves on.",
    step: (position, total) => `${position} of ${total}`,
    announce: "And the winner is…",
    openEnvelope: "Open the envelope",
    next: "Next category",
    toHeadline: "On to Game of the Year",
    finish: "End the ceremony",
    toCandidates: "See every candidate",
    candidatesTitle: (year) => `The candidates of ${year}`,
    endTitle: "That's the night",
    thanks: (name) => `Thank you, ${name}`,
    seeList: "See the list",
    again: "Watch again",
  },
}

export const MESSAGES = { "pt-BR": ptBR, en } as const

export type Locale = keyof typeof MESSAGES

export const LOCALES = Object.keys(MESSAGES) as Locale[]
