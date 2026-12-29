import type { PartId } from "@/lib/types";

export type GuideSection = {
  title: string;
  paragraphs?: string[];
  items?: string[];
  after?: string;
};

export type PartGuide = {
  title: string;
  lead: string;
  sections: GuideSection[];
  faq: { q: string; a: string }[];
};

export const PART_GUIDES: Record<PartId, PartGuide> = {
  cpu: {
    title: "Como escolher um processador",
    lead: "O processador executa as instruções de tudo o que roda no PC. Escolher bem significa combinar o modelo com o seu uso e garantir que ele encaixe na sua placa-mãe.",
    sections: [
      {
        title: "Compatibilidade com a placa-mãe",
        paragraphs: [
          "Cada processador usa um soquete específico. Os Ryzen das séries 1000 a 5000 usam AM4, e os Ryzen 7000 em diante usam AM5. Na Intel, os Core de 12ª a 14ª geração usam LGA 1700, e os Core Ultra 200 usam LGA 1851.",
          "Mesmo com o soquete certo, a placa-mãe pode precisar de uma atualização de BIOS. Confira a lista de processadores suportados no site do fabricante da placa antes de comprar.",
        ],
      },
      {
        title: "Núcleos e desempenho para o seu uso",
        items: [
          "Uso básico, estudos e escritório: 4 a 6 núcleos dão conta com folga.",
          "Jogos: 6 núcleos modernos já entregam bom desempenho. Modelos com mais cache, como os Ryzen X3D, se destacam nessa tarefa.",
          "Edição de vídeo, renderização e transmissões: 8 núcleos ou mais reduzem o tempo de espera.",
        ],
      },
      {
        title: "Vídeo integrado e cooler",
        paragraphs: [
          "Se você não vai usar placa de vídeo dedicada, escolha um processador com vídeo integrado. Na Intel, os modelos com final F não têm vídeo integrado. Na AMD AM4, só os modelos com final G costumam ter. Os Ryzen 7000 e 9000 têm vídeo integrado básico, exceto os modelos com final F.",
          "Veja também se o cooler acompanha a peça. Vários modelos mais potentes são vendidos sem cooler.",
        ],
      },
      {
        title: "O que verificar em um processador usado",
        items: [
          "Processadores AM4 têm pinos embaixo. Confira se nenhum está torto ou quebrado.",
          "Nos modelos LGA, observe se os contatos estão limpos e sem marcas de queimado.",
          "Peça para ver o processador funcionando e confira o modelo no Gerenciador de Tarefas ou no CPU-Z.",
          "Rode um teste de carga por alguns minutos e observe se o PC trava ou reinicia.",
        ],
      },
    ],
    faq: [
      {
        q: "Vale a pena comprar processador usado?",
        a: "Em geral, sim. Processadores costumam durar muitos anos quando usados sem overclock exagerado. Compare o preço com o de um novo e teste antes de pagar.",
      },
      {
        q: "Ryzen ou Intel?",
        a: "Os dois têm boas opções. Compare o custo do conjunto com placa-mãe e memória, porque a plataforma escolhida pesa no preço final.",
      },
    ],
  },
  motherboard: {
    title: "Como escolher uma placa-mãe",
    lead: "A placa-mãe conecta todas as peças do computador. Ela define qual processador, qual memória e quantos discos você poderá usar.",
    sections: [
      {
        title: "Soquete e chipset",
        paragraphs: [
          "Comece pelo processador. Para Ryzen AM4, as placas A520, B450 e B550 são as mais comuns. Para Ryzen AM5, procure A620, B650 ou B850. Para Intel de 12ª a 14ª geração, as opções populares são H610, B660 e B760.",
          "Os chipsets da linha B costumam oferecer o melhor equilíbrio entre preço e recursos. As linhas A e H são mais simples, e as linhas X e Z atendem quem quer mais conexões e ajustes.",
        ],
      },
      {
        title: "Formato e recursos",
        items: [
          "Formato: ATX, micro-ATX ou mini-ITX. O gabinete precisa aceitar o tamanho escolhido.",
          "Memória: confira se a placa usa DDR4 ou DDR5. Os dois tipos não são intercambiáveis.",
          "Armazenamento: veja quantos encaixes M.2 e portas SATA existem.",
          "Conexões: Wi-Fi integrado, quantidade de portas USB e saída de vídeo, caso use vídeo integrado.",
        ],
      },
      {
        title: "Alimentação do processador",
        paragraphs: [
          "O circuito que alimenta o processador, chamado VRM, faz diferença em modelos mais potentes. Para processadores de alto consumo, prefira placas com dissipadores sobre o VRM.",
        ],
      },
      {
        title: "O que verificar em uma placa-mãe usada",
        items: [
          "Em placas com soquete LGA, examine os pinos do soquete com uma lanterna. Pino torto pode impedir o funcionamento.",
          "Procure capacitores estufados, manchas escuras ou sinais de oxidação.",
          "Teste os slots de memória, as portas USB, a rede e o áudio.",
          "Pergunte se acompanha o espelho traseiro e as antenas de Wi-Fi, quando houver.",
        ],
      },
    ],
    faq: [
      {
        q: "Preciso atualizar a BIOS?",
        a: "Às vezes. Se o processador for mais novo que a placa, uma atualização pode ser necessária. Placas com botão de atualização sem processador facilitam esse processo.",
      },
      {
        q: "Uma placa-mãe cara deixa o PC mais rápido?",
        a: "O ganho direto costuma ser pequeno. O valor extra paga por mais conexões, melhor alimentação e recursos extras.",
      },
    ],
  },
  ram: {
    title: "Como escolher memória RAM",
    lead: "A memória RAM guarda os dados que o PC está usando no momento. Com pouca memória, o sistema fica lento ao abrir vários programas.",
    sections: [
      {
        title: "DDR4 ou DDR5",
        paragraphs: [
          "O tipo de memória é definido pela placa-mãe. DDR4 e DDR5 têm encaixes diferentes e não funcionam juntas. Plataformas AM5 usam apenas DDR5, e AM4 usa DDR4. Em Intel de 12ª a 14ª geração, depende do modelo da placa-mãe.",
          "Notebooks usam módulos menores, chamados SO-DIMM. Confira o formato antes de comprar.",
        ],
      },
      {
        title: "Quanta memória você precisa",
        items: [
          "8 GB: uso leve, como navegação e documentos.",
          "16 GB: o ponto de partida recomendado para jogos e trabalho no dia a dia.",
          "32 GB: jogos mais pesados, edição de vídeo e muitos programas abertos.",
          "64 GB ou mais: projetos profissionais de vídeo, 3D e máquinas virtuais.",
        ],
      },
      {
        title: "Frequência e dual channel",
        paragraphs: [
          "Usar dois pentes iguais ativa o dual channel e melhora o desempenho, principalmente em PCs com vídeo integrado. Prefira kits vendidos em par.",
          "Para DDR4, 3200 MHz é uma escolha comum. Para DDR5, 5600 a 6000 MHz atende bem a maioria dos usos. Ative o perfil XMP ou EXPO na BIOS para usar a velocidade anunciada.",
        ],
      },
      {
        title: "O que verificar em uma memória usada",
        items: [
          "Leia a etiqueta do pente para confirmar capacidade, tipo e frequência.",
          "Observe se os contatos dourados estão limpos e sem riscos profundos.",
          "Rode o Diagnóstico de Memória do Windows ou o MemTest86 para procurar erros.",
        ],
      },
    ],
    faq: [
      {
        q: "Posso misturar memórias de marcas diferentes?",
        a: "Pode funcionar, mas o conjunto roda na velocidade do pente mais lento e há risco de instabilidade. O ideal é usar pentes iguais.",
      },
      {
        q: "Memória usada é confiável?",
        a: "Costuma ser. A memória RAM tem pouco desgaste, e um teste de erros ajuda a identificar defeitos.",
      },
    ],
  },
  gpu: {
    title: "Como escolher uma placa de vídeo",
    lead: "A placa de vídeo é a peça que mais influencia o desempenho em jogos e em programas de 3D e edição. A escolha depende da resolução do seu monitor e do orçamento.",
    sections: [
      {
        title: "Resolução e memória de vídeo",
        items: [
          "Full HD (1080p): placas de entrada e intermediárias atendem bem. Prefira pelo menos 8 GB de memória de vídeo.",
          "Quad HD (1440p): procure modelos intermediários com 12 GB ou mais.",
          "4K: exige placas de alto desempenho, de preferência com 16 GB ou mais.",
        ],
        after:
          "A quantidade de memória não define sozinha a velocidade. Compare testes de desempenho do modelo nos jogos ou programas que você usa.",
      },
      {
        title: "Fonte e espaço no gabinete",
        paragraphs: [
          "Confira a potência de fonte recomendada pelo fabricante e os conectores de energia exigidos. Algumas placas usam conectores de 8 pinos, e modelos mais novos podem usar o conector de 16 pinos.",
          "Meça o comprimento disponível no gabinete. Placas com três ventoinhas podem passar de 30 cm.",
        ],
      },
      {
        title: "Recursos extras",
        paragraphs: [
          "Tecnologias de reconstrução de imagem, como DLSS, FSR e XeSS, aumentam os quadros por segundo. Para edição e 3D, verifique se o seu programa aproveita melhor placas NVIDIA, AMD ou Intel.",
        ],
      },
      {
        title: "O que verificar em uma placa de vídeo usada",
        items: [
          "Use o GPU-Z para confirmar o modelo e a quantidade de memória.",
          "Rode um jogo pesado ou um teste de estresse por 15 a 20 minutos e observe a temperatura.",
          "Fique atento a artefatos na tela, travamentos ou desligamentos.",
          "Escute as ventoinhas e veja se todas giram sem ruídos estranhos.",
          "Pergunte se ainda há garantia e se existe nota fiscal.",
        ],
      },
    ],
    faq: [
      {
        q: "Placa usada em mineração é um problema?",
        a: "Nem sempre, mas o uso contínuo desgasta ventoinhas e pasta térmica. Teste com atenção e considere o custo de uma manutenção.",
      },
      {
        q: "Minha placa de vídeo vai funcionar em uma placa-mãe antiga?",
        a: "Em geral, sim, porque o encaixe PCIe é compatível entre gerações. Algumas placas recentes perdem desempenho em PCIe 3.0.",
      },
    ],
  },
  storage: {
    title: "Como escolher SSD ou HD",
    lead: "O armazenamento guarda o sistema, os programas e os seus arquivos. Um SSD deixa o computador muito mais ágil no dia a dia.",
    sections: [
      {
        title: "SSD NVMe, SSD SATA ou HD",
        items: [
          "SSD NVMe: o mais rápido. Usa o encaixe M.2 da placa-mãe e é a melhor opção para o sistema.",
          "SSD SATA: boa opção para PCs mais antigos sem encaixe M.2.",
          "HD: mais lento, mas barato por terabyte. Serve para guardar arquivos grandes e backups.",
        ],
        after:
          "Nem todo encaixe M.2 aceita os dois tipos de SSD. Consulte o manual da placa-mãe para saber se ele suporta NVMe, SATA ou ambos.",
      },
      {
        title: "Qual capacidade escolher",
        paragraphs: [
          "Para o sistema e programas, 500 GB é um mínimo confortável. Quem instala jogos atuais deve considerar 1 TB ou mais, já que alguns títulos passam de 100 GB.",
          "Deixe sempre um espaço livre no SSD. Um disco quase cheio pode perder velocidade.",
        ],
      },
      {
        title: "Durabilidade",
        paragraphs: [
          "Os fabricantes informam o TBW, a quantidade de dados que pode ser gravada no SSD durante a garantia. Para uso doméstico, a maioria dos modelos de marcas conhecidas dura muitos anos.",
        ],
      },
      {
        title: "O que verificar em um SSD ou HD usado",
        items: [
          "Use o CrystalDiskInfo para ver a saúde do disco, as horas de uso e o total gravado.",
          "Em HDs, desconfie de setores realocados ou pendentes e de barulhos de clique.",
          "Confirme a capacidade real no sistema e faça um teste de velocidade.",
          "Compare com o preço de um novo. Em SSDs, a diferença às vezes é pequena.",
        ],
      },
    ],
    faq: [
      {
        q: "Vale a pena comprar HD usado?",
        a: "Só com a saúde verificada e para arquivos que também tenham backup. HDs têm peças mecânicas que se desgastam com o tempo.",
      },
      {
        q: "SSD PCIe 4.0 funciona em placa PCIe 3.0?",
        a: "Sim. Ele funciona na velocidade máxima suportada pela placa-mãe.",
      },
    ],
  },
  psu: {
    title: "Como escolher uma fonte",
    lead: "A fonte alimenta todas as peças do PC. Uma fonte de má qualidade pode causar travamentos e danificar outros componentes.",
    sections: [
      {
        title: "Qual potência usar",
        paragraphs: [
          "Some o consumo do processador e da placa de vídeo e deixe uma margem de segurança. A recomendação do fabricante da placa de vídeo é um bom ponto de partida.",
        ],
        items: [
          "PC sem placa de vídeo dedicada: 400 W a 500 W costumam bastar.",
          "PC gamer intermediário: 550 W a 650 W atendem a maioria das configurações.",
          "Placas de vídeo de alto desempenho: 750 W ou mais, conforme a recomendação do fabricante.",
        ],
      },
      {
        title: "Eficiência e qualidade",
        paragraphs: [
          "O selo 80 Plus indica eficiência energética. Ele ajuda na comparação, mas não garante sozinho a qualidade. Procure análises técnicas do modelo e prefira marcas com boa garantia.",
          "Verifique se a fonte tem PFC ativo e proteções contra sobretensão, sobrecorrente e curto-circuito.",
        ],
      },
      {
        title: "Conectores e formato",
        items: [
          "Confira se há conectores suficientes para a placa de vídeo e para o processador.",
          "Fontes modulares permitem usar só os cabos necessários e facilitam a organização.",
          "Gabinetes compactos podem exigir fonte no formato SFX.",
        ],
      },
      {
        title: "O que verificar em uma fonte usada",
        items: [
          "Pergunte a idade da fonte e se ainda está na garantia.",
          "Observe cheiro de queimado, poeira excessiva e ruído na ventoinha.",
          "Teste o PC em carga para ver se há desligamentos.",
          "Em fontes modulares, use apenas os cabos originais do mesmo modelo.",
        ],
      },
    ],
    faq: [
      {
        q: "Vale a pena comprar fonte usada?",
        a: "Pode valer se for um modelo de qualidade, recente e com garantia. Fontes genéricas ou muito antigas são um risco para o restante do PC.",
      },
      {
        q: "Uma fonte mais potente gasta mais energia?",
        a: "Não. A fonte entrega apenas o que o PC consome. A eficiência é o que influencia o consumo na tomada.",
      },
    ],
  },
  case: {
    title: "Como escolher um gabinete",
    lead: "O gabinete abriga as peças e influencia a temperatura, o ruído e a facilidade de montagem do computador.",
    sections: [
      {
        title: "Tamanho e compatibilidade",
        items: [
          "Placa-mãe: confira se o gabinete aceita ATX, micro-ATX ou mini-ITX.",
          "Placa de vídeo: veja o comprimento máximo suportado.",
          "Cooler do processador: confira a altura máxima para air cooler.",
          "Water cooler: verifique os tamanhos de radiador aceitos na frente e no topo.",
        ],
      },
      {
        title: "Fluxo de ar",
        paragraphs: [
          "Gabinetes com frente em tela costumam ventilar melhor que os de frente fechada. Uma configuração simples usa ventoinhas puxando ar pela frente e expulsando pela traseira e pelo topo.",
          "Veja quantas ventoinhas acompanham o gabinete. Se vier sem nenhuma, inclua esse custo na conta.",
        ],
      },
      {
        title: "Detalhes que fazem diferença",
        items: [
          "Filtros de poeira removíveis facilitam a limpeza.",
          "Espaço atrás da placa-mãe ajuda a organizar os cabos.",
          "Portas USB frontais e USB-C são úteis no dia a dia.",
        ],
      },
      {
        title: "O que verificar em um gabinete usado",
        items: [
          "Confira se o vidro temperado está sem trincas ou lascas.",
          "Teste o botão de ligar e as portas frontais.",
          "Veja se acompanham parafusos, espaçadores e tampas laterais.",
          "Procure amassados e ferrugem.",
        ],
      },
    ],
    faq: [
      {
        q: "Gabinete usado compensa?",
        a: "Sim, desde que esteja inteiro e comporte as suas peças. É uma das peças com menor risco de defeito.",
      },
      {
        q: "Gabinete com frente de vidro esquenta mais?",
        a: "Pode esquentar se a entrada de ar for limitada. Modelos com entradas laterais ou inferiores amplas reduzem esse problema.",
      },
    ],
  },
  cooler: {
    title: "Como escolher um cooler",
    lead: "O cooler retira o calor do processador. Um bom resfriamento mantém o desempenho estável e deixa o PC mais silencioso.",
    sections: [
      {
        title: "Air cooler ou water cooler",
        paragraphs: [
          "Air coolers em torre são simples, duráveis e atendem a maioria dos processadores. Water coolers selados ajudam em processadores de alto consumo e liberam espaço ao redor do soquete, mas têm uma bomba que pode falhar com o tempo.",
        ],
        items: [
          "Processadores de entrada: o cooler original ou um air cooler simples costuma bastar.",
          "Processadores intermediários: um air cooler em torre com ventoinha de 120 mm é uma escolha equilibrada.",
          "Processadores de alto consumo: air cooler de torre dupla ou water cooler de 240 mm a 360 mm.",
        ],
      },
      {
        title: "Compatibilidade",
        items: [
          "Confira se o cooler tem suporte para o soquete do seu processador.",
          "Compare a altura do air cooler com o limite do gabinete.",
          "Verifique se o cooler não encosta nos pentes de memória.",
          "Para water cooler, confirme se o gabinete aceita o tamanho do radiador.",
        ],
      },
      {
        title: "Pasta térmica",
        paragraphs: [
          "Sempre aplique pasta térmica nova ao instalar um cooler. Uma pequena quantidade no centro do processador é suficiente.",
        ],
      },
      {
        title: "O que verificar em um cooler usado",
        items: [
          "Confira se todos os suportes e parafusos do seu soquete estão incluídos.",
          "Veja se a base está lisa e se as aletas não estão muito amassadas.",
          "Gire a ventoinha e escute se há ruídos.",
          "Em water coolers, procure sinais de vazamento e confirme que a bomba funciona.",
        ],
      },
    ],
    faq: [
      {
        q: "Water cooler usado vale a pena?",
        a: "Exige mais cuidado que um air cooler. Prefira modelos recentes e teste as temperaturas antes de comprar.",
      },
      {
        q: "Qual temperatura é normal para o processador?",
        a: "Varia conforme o modelo. Em uso pesado, muitos processadores modernos trabalham entre 70 °C e 90 °C. Consulte o limite informado pelo fabricante.",
      },
    ],
  },
};

export const SAFE_BUY_TIPS = [
  "Prefira encontrar o vendedor em um local público e movimentado.",
  "Teste a peça antes de pagar sempre que possível.",
  "Desconfie de preços muito abaixo do mercado.",
  "Evite pagar adiantado fora das plataformas com proteção ao comprador.",
  "Compare com o preço da peça nova, que inclui garantia.",
];
