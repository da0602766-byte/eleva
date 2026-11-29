import type { WeatherEventType } from '../types/climate';

export interface ExpertTip {
  id: string;
  category: string;
  title: string;
  suggestion: string;
  actionHint: string;
  eventType: WeatherEventType;
}

export const EXPERT_TIPS_LIBRARY: ExpertTip[] = [
  {
    id: 'tip_01',
    category: 'Elevação de Estoque',
    title: 'Mantenha itens críticos acima da linha de piso',
    suggestion:
      'Armazene insumos eletrônicos, embalagens secas e matérias-primas sensíveis em porta-paletes ou estrados acima de 80 cm do piso térreo.',
    actionHint: 'Revisar altura dos estrados no galpão principal',
    eventType: 'enchente',
  },
  {
    id: 'tip_02',
    category: 'Drenagem Pluvial',
    title: 'Limpe calhas e ralos antes da temporada de chuvas',
    suggestion:
      'Folhas e detritos em grelhas de pátio multiplicam o acúmulo de água em poucos minutos. Programe inspeção quinzenal de toda a rede pluvial.',
    actionHint: 'Agendar desobstrução preventiva de calhas e caixas de areia',
    eventType: 'chuva_forte',
  },
  {
    id: 'tip_03',
    category: 'Proteção Elétrica',
    title: 'Identifique disjuntores do térreo com etiquetas visíveis',
    suggestion:
      'Peça a um profissional habilitado que mapeie os circuitos e avalie a continuidade dos sistemas antes da temporada de chuvas.',
    actionHint: 'Etiquetar quadros elétricos por setor e pavimento',
    eventType: 'enchente',
  },
  {
    id: 'tip_04',
    category: 'Continuidade de TI',
    title: 'Teste a autonomia real dos nobreaks e backups externos',
    suggestion:
      'Baterias de nobreak perdem eficiência silenciosamente. Faça testes trimestrais de carga e confirme se cópias críticas replicam fora da unidade física.',
    actionHint: 'Validar autonomia dos nobreaks e restauração do backup off-site',
    eventType: 'tempestade',
  },
  {
    id: 'tip_05',
    category: 'Frota e Pátio',
    title: 'Defina rota rápida de abrigo contra granizo',
    suggestion:
      'Reserve vagas cobertas e planeje a transferência preventiva da frota antes da ocorrência de granizo.',
    actionHint: 'Mapear vagas cobertas de contingência para a frota',
    eventType: 'granizo',
  },
  {
    id: 'tip_06',
    category: 'Estrutura e Cobertura',
    title: 'Inspecione rufos, telhas metálicas e fixações',
    suggestion:
      'Parafusos frouxos em beirais costumam ser o primeiro ponto de arranque em vendavais. Uma revisão semestral evita destelhamento e perda de estoque.',
    actionHint: 'Vistoriar fixação de telhas, rufos e exaustores de cobertura',
    eventType: 'vendaval',
  },
  {
    id: 'tip_07',
    category: 'Barreiras Móveis',
    title: 'Teste a vedação das comportas antes do alerta',
    suggestion:
      'Borrachas ressecadas comprometem barreiras contra água. Realize um simulado rápido de encaixe nas docas e acessos térreos a cada trimestre.',
    actionHint: 'Testar vedação e travamento das comportas nas docas',
    eventType: 'enchente',
  },
  {
    id: 'tip_08',
    category: 'Documentação e Seguros',
    title: 'Mantenha inventário atualizado com notas e fotos',
    suggestion:
      'Em sinistros climáticos, registros fotográficos prévios e valores atualizados no inventário aceleram o acionamento do seguro e a retomada operacional.',
    actionHint: 'Atualizar valores e fotos dos ativos de maior valor',
    eventType: 'estavel',
  },
  {
    id: 'tip_09',
    category: 'Energia de Contingência',
    title: 'Garanta combustível e partida semanal do gerador',
    suggestion:
      'Acione o gerador sob carga por 15 minutos regularmente e mantenha reserva mínima de combustível para 24 horas de operação essencial.',
    actionHint: 'Executar teste de partida e checar nível do tanque do gerador',
    eventType: 'tempestade',
  },
  {
    id: 'tip_10',
    category: 'Proteção de Vidros',
    title: 'Use telas ou películas em claraboias e fachadas',
    suggestion:
      'Coberturas translúcidas e grandes vãos envidraçados sofrem alto impacto em granizo. Películas de segurança e telas evitam estilhaços sobre equipes e máquinas.',
    actionHint: 'Inspecionar integridade de claraboias e fachadas envidraçadas',
    eventType: 'granizo',
  },
  {
    id: 'tip_11',
    category: 'Pátio Externo',
    title: 'Elimine objetos soltos que viram projéteis no vento',
    suggestion:
      'Proteja paletes, placas móveis, tonéis e lonas com antecedência, enquanto o pátio estiver em condições seguras.',
    actionHint: 'Verificar amarração de cargas e materiais soltos no pátio',
    eventType: 'vendaval',
  },
  {
    id: 'tip_12',
    category: 'Retorno de Esgoto',
    title: 'Instale válvulas de retenção em ralos térreos',
    suggestion:
      'Mesmo quando comportas seguram a frente do imóvel, a água pode subir pela tubulação interna. Válvulas antirretorno protegem banheiros e áreas técnicas.',
    actionHint: 'Checar válvulas de retenção nas saídas de drenagem térreas',
    eventType: 'enchente',
  },
  {
    id: 'tip_13',
    category: 'Equipamentos Móveis',
    title: 'Defina estacionamento elevado para empilhadeiras',
    suggestion:
      'Baterias tracionárias e controladores eletrônicos sofrem dano total com poucos centímetros de água. Estacione sobre rampa ou mezanino em alertas de rio alto.',
    actionHint: 'Designar área elevada fixa para estacionamento de empilhadeiras',
    eventType: 'enchente',
  },
  {
    id: 'tip_14',
    category: 'Proteção contra Surtos',
    title: 'Instale DPS nos quadros de força e rede',
    suggestion:
      'Dispositivos de proteção contra surtos (DPS) reduzem drasticamente queima de motores, climatizadores e servidores durante tempestades elétricas.',
    actionHint: 'Confirmar estado dos módulos DPS no quadro geral de entrada',
    eventType: 'tempestade',
  },
  {
    id: 'tip_15',
    category: 'Cadeia de Suprimentos',
    title: 'Tenha fornecedores alternativos fora da mesma bacia',
    suggestion:
      'Diversificar parceiros logísticos em regiões distintas evita paralisações quando vias locais ficam interditadas por chuva intensa ou alagamento.',
    actionHint: 'Revisar lista de fornecedores e transportadoras de contingência',
    eventType: 'estavel',
  },
  {
    id: 'tip_16',
    category: 'Bombas de Recalque',
    title: 'Verifique boias automáticas e bombas reserva',
    suggestion:
      'Testar o acionamento automático das bombas de drenagem mensalmente evita descobrir falhas elétricas ou entupimentos somente durante uma chuva forte.',
    actionHint: 'Testar funcionamento automático das bombas de recalque',
    eventType: 'chuva_forte',
  },
  {
    id: 'tip_17',
    category: 'Comunicação de Crise',
    title: 'Mantenha árvore de acionamento acessível offline',
    suggestion:
      'Liste contatos de líderes de turno, manutenção, elétrica, Defesa Civil (199) e Bombeiros (193) em local visível e cópia impressa na portaria.',
    actionHint: 'Atualizar quadro de contatos de emergência na portaria',
    eventType: 'estavel',
  },
  {
    id: 'tip_18',
    category: 'Portões e Docas',
    title: 'Trave portões seccionados em ventos fortes',
    suggestion:
      'Portões industriais de grande vão sofrem pressão aerodinâmica intensa quando abertos parcialmente. Mantenha-os fechados e travados durante rajadas.',
    actionHint: 'Inspecionar travas e trilhos dos portões das docas',
    eventType: 'vendaval',
  },
  {
    id: 'tip_19',
    category: 'Monitoramento Hidrométrico',
    title: 'Calibre limites de alerta com margem de mobilização',
    suggestion:
      'Configure o nível de atenção pelo menos 80 cm abaixo da cota do piso para garantir tempo seguro de movimentação antes que a água alcance o pátio.',
    actionHint: 'Validar margem entre cota de atenção e cota do piso nas Configurações',
    eventType: 'enchente',
  },
  {
    id: 'tip_20',
    category: 'Vedação Perimetral',
    title: 'Inspecione juntas de dilatação e esquadrias',
    suggestion:
      'Infiltrações em chuvas com vento lateral atingem equipamentos encostados em paredes externas. Afaste máquinas sensíveis pelo menos 30 cm das paredes.',
    actionHint: 'Verificar vedações de janelas e afastamento de máquinas das paredes',
    eventType: 'chuva_forte',
  },
  {
    id: 'tip_21',
    category: 'Treinamento Rápido',
    title: 'Simule o protocolo de 15 minutos com a equipe',
    suggestion:
      'Defina responsáveis por medidas preventivas e ensaie com a equipe o plano de proteção das pessoas.',
    actionHint: 'Realizar alinhamento rápido de papéis do plano de contingência',
    eventType: 'estavel',
  },
];

/**
 * Computes a deterministic calendar day index (UTC-safe local calendar date)
 * so the tip rotates once per calendar day and stays consistent all day long.
 */
export function getLocalDayNumber(date: Date): number {
  const utcMidnight = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.floor(utcMidnight / 86_400_000);
}

export function getDailyExpertTip(date: Date = new Date(), offsetDays = 0): {
  tip: ExpertTip;
  index: number;
  total: number;
  formattedDate: string;
} {
  const total = EXPERT_TIPS_LIBRARY.length;
  const targetDate = new Date(date.getFullYear(), date.getMonth(), date.getDate() + offsetDays);
  const dayNum = getLocalDayNumber(targetDate);
  const index = ((dayNum % total) + total) % total;

  const formattedDate = new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(targetDate);

  return {
    tip: EXPERT_TIPS_LIBRARY[index],
    index,
    total,
    formattedDate,
  };
}
