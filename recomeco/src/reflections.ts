import { originalReflections } from './model'

const openings = [
  ['A família também precisa de cuidado.', 'Cada pessoa da família tem seu tempo.', 'Escutar pode aliviar o peso da conversa.', 'Afeto e limites podem caminhar juntos.', 'Uma conversa calma abre espaço para o diálogo.', 'Buscar apoio é um gesto de cuidado com a família.', 'Você pode acolher sem assumir todas as responsabilidades.', 'A confiança pode ser reconstruída aos poucos.', 'Momentos simples de convivência têm valor.', 'É possível estar presente sem ter todas as respostas.'],
  ['Um limite claro pode proteger seu bem-estar.', 'Dizer não pode ser um gesto de cuidado.', 'Seu descanso também merece espaço.', 'Ajudar alguém não exige carregar tudo sozinho.', 'Você pode respeitar o outro e preservar seus limites.', 'Pedir tempo antes de responder é válido.', 'Seu valor não depende de resolver tudo.', 'É possível apoiar sem assumir as decisões alheias.', 'Cuide da sua rotina enquanto oferece apoio.', 'Reconhecer o que está ao seu alcance ajuda a escolher o próximo passo.'],
  ['Recomeçar é uma possibilidade de hoje.', 'Uma dificuldade não apaga o caminho percorrido.', 'O próximo passo pode ser pequeno.', 'Seu esforço merece reconhecimento.', 'É permitido ajustar o plano.', 'A recuperação tem espaço para aprender.', 'Retomar uma rotina pode começar por um detalhe.', 'Lembrar o que já ajudou pode orientar o dia.', 'O progresso pode aparecer em escolhas discretas.', 'Seu percurso não precisa seguir o ritmo de ninguém.'],
  ['Você pode pedir para ser ouvido.', 'Uma pergunta sincera abre espaço para entender.', 'Falar sobre o que sente pode esclarecer o que precisa.', 'Uma pausa pode ajudar quando a conversa pesa.', 'Você pode escolher um bom momento para conversar.', 'Ouvir com atenção já é uma forma de cuidado.', 'Nomear uma preocupação pode tornar a conversa mais clara.', 'Uma conversa pode começar com poucas palavras.', 'Vale perguntar antes de presumir.', 'Você pode falar de seus limites com gentileza.'],
  ['Você merece ser ouvido com respeito.', 'Pedir apoio pode aliviar o peso do dia.', 'Há espaço para falar mesmo sem ter tudo organizado.', 'Aceitar companhia pode ser um primeiro passo.', 'Você pode contar como se sente no seu ritmo.', 'Uma presença atenta pode fazer diferença.', 'É válido procurar alguém de confiança.', 'Você merece cuidado em dias bons e difíceis.', 'Gentileza também pode começar consigo.', 'Uma rede de apoio se constrói aos poucos.'],
  ['A fé pode oferecer consolo em dias difíceis.', 'A oração pode abrir espaço para a esperança.', 'A misericórdia convida a recomeçar.', 'A gratidão pode reconhecer o bem de hoje.', 'O amor ao próximo começa em gestos concretos.', 'A esperança pode acompanhar um pequeno passo.', 'O silêncio pode ser um momento de reflexão e oração.', 'A compaixão também se estende a você.', 'Estender a mão é uma forma de viver o amor.', 'A comunidade de fé pode oferecer companhia na caminhada.'],
]

const practices = [
  'Hoje, escolha uma ação que caiba na sua rotina.',
  'Anote o que gostaria de lembrar mais tarde.',
  'Considere dividir esse pensamento com alguém de confiança.',
  'Reserve alguns minutos para refletir sobre isso.',
  'Observe como essa ideia aparece no seu dia.',
  'Lembre de uma ocasião em que você encontrou apoio.',
  'Identifique uma necessidade que merece atenção hoje.',
  'Pense em um gesto de cuidado que você pode oferecer a si.',
  'Se fizer sentido, converse sobre isso em um momento tranquilo.',
  'Experimente começar pelo que está ao seu alcance agora.',
]

const closings = [
  'Siga no seu ritmo.', 'Dê espaço ao descanso.', 'Reconheça o esforço de hoje.',
  'Você pode pedir companhia.', 'Respeite seu tempo.', 'Uma escolha de cada vez.',
  'Volte a essa ideia quando precisar.', 'Trate-se com gentileza.',
  'Deixe espaço para o que sentir.', 'Um começo simples também vale.',
]

export const reflectionThemes = originalReflections.map(({ theme }) => theme)
export const reflections: { id: string; theme: string; text: string; source?: string }[] = [
  ...originalReflections,
  ...Array.from({ length: 1000 }, (_, index) =>
    originalReflections.map(({ id, theme }, themeIndex) => ({
      id: `${id}-${index + 1}`,
      theme,
      text: `${openings[themeIndex][index % 10]} ${practices[Math.floor(index / 10) % 10]} ${closings[Math.floor(index / 100)]}`,
    })),
  ).flat(),
]
