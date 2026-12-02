// Um exercício, várias variações: "Tríceps francês" com halter, polia + corda, polia + barra V...
// Os nomes guardados não mudam (histórico, backup e planilha continuam iguais); aqui só se decide
// a que família cada registro pertence e como a variação aparece.

const fold = (x: string) => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const esc = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Nome guardado → [família, detalhe da variação que estava no nome (pegada, ângulo...)]. */
const ALIAS: Record<string, [string, string?]> = {
  // Tríceps
  'triceps polia barra v': ['Tríceps na polia'], 'triceps corda': ['Tríceps na polia'], 'triceps barra reta': ['Tríceps na polia'],
  'triceps unilateral': ['Tríceps na polia'], 'triceps na polia': ['Tríceps na polia'], 'triceps pulley': ['Tríceps na polia'],
  'triceps frances na polia barra v': ['Tríceps francês'], 'triceps frances na polia': ['Tríceps francês'], 'triceps acima da cabeca': ['Tríceps francês'],
  'triceps testa com halteres': ['Tríceps testa'], 'triceps testa barra v': ['Tríceps testa'],
  // Bíceps
  'rosca na polia': ['Rosca direta'], 'rosca na polia unilateral': ['Rosca direta'], 'rosca na polia alongada': ['Rosca direta'],
  'rosca alternada': ['Rosca direta', 'alternada'], 'rosca scott unilateral': ['Rosca Scott'],
  // Ombros
  'desenvolvimento de ombros': ['Desenvolvimento'], 'elevacao lateral unilateral': ['Elevação lateral'],
  // Peito
  'crucifixo na polia': ['Crucifixo'], 'crucifixo de peito': ['Crucifixo'], 'crucifixo inclinado': ['Crucifixo', 'inclinado'],
  'voador (peck deck)': ['Crucifixo', 'voador'], 'voador': ['Crucifixo', 'voador'],
  // Costas
  'puxada alta aberta': ['Puxada alta', 'aberta'], 'puxada alta neutra': ['Puxada alta', 'neutra'], 'puxada alta pronada': ['Puxada alta', 'pronada'],
  'puxada alta supinada': ['Puxada alta', 'supinada'], 'puxada alta triangulo': ['Puxada alta', 'triângulo'], 'puxada alta unilateral': ['Puxada alta'],
  'remada baixa aberta': ['Remada baixa', 'aberta'], 'remada baixa neutra': ['Remada baixa', 'neutra'],
  'remada curvada supinada': ['Remada curvada', 'supinada'], 'barra fixa supinada': ['Barra fixa', 'supinada'],
  'remada alta com apoio no peito': ['Remada alta'], 'pull over na polia': ['Pullover'], 'pullover na polia': ['Pullover'],
  // Pernas
  'leg press 45°': ['Leg press'], 'leg press horizontal': ['Leg press', 'horizontal'], 'leg press unilateral': ['Leg press'],
  'cadeira extensora unilateral': ['Cadeira extensora'], 'agachamento livre': ['Agachamento'], 'agachamento goblet': ['Agachamento', 'goblet'],
  'panturrilha em pe': ['Panturrilha', 'em pé'], 'panturrilha sentada': ['Panturrilha', 'sentada'], 'panturrilha no leg press': ['Panturrilha', 'no leg press'],
  'levantamento romeno (stiff)': ['Stiff', 'romeno'], 'levantamento terra romeno': ['Stiff', 'romeno'],
};
// Toda família também é nome válido (exercício novo criado já com o nome da família).
for (const [fam] of Object.values({ ...ALIAS })) ALIAS[fold(fam)] ??= [fam];

/** Palavras de equipamento que saem do nome quando o equipamento já as mostra. */
const EQUIP_WORDS = ['barra v', 'barra w', 'barra reta', 'barra livre', 'polia alta', 'polia baixa', 'polia', 'halteres', 'halter', 'maquina articulada', 'maquina', 'smith', 'corda', 'com anilhas', 'anilhas', 'apoio no peito', '45°', 'unilateral'];

function stripEquipment(name: string, equipment: string) {
  const eq = fold(equipment);
  let out = name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(), keep = name;
  for (const w of EQUIP_WORDS) {
    if (!eq.includes(w)) continue;
    const re = new RegExp(`\\s*\\b(?:na|no|com|em|de)?\\s*${esc(w)}(?=\\s|$)`, 'g');
    let m: RegExpExecArray | null; const cuts: [number, number][] = [];
    while ((m = re.exec(out))) cuts.push([m.index, m.index + m[0].length]);
    for (const [a, b] of cuts.reverse()) { out = out.slice(0, a) + out.slice(b); keep = keep.slice(0, a) + keep.slice(b); }
  }
  keep = keep.replace(/\s{2,}/g, ' ').trim();
  return keep.length >= 3 ? keep : name;
}

/** Família (nome do exercício sem o equipamento) e detalhe da variação que vinha no nome. */
export function familyOf(name?: string | null, equipment?: string | null): { family: string; detail: string } {
  const n = String(name || '').trim(), eq = String(equipment || '');
  if (!n) return { family: '', detail: '' };
  const f = fold(n);
  if (f === 'triceps') return { family: /maquina/.test(fold(eq)) ? 'Tríceps máquina' : /polia/.test(fold(eq)) ? 'Tríceps na polia' : 'Tríceps', detail: '' };
  const a = ALIAS[f];
  if (a) return { family: a[0], detail: a[1] || '' };
  return { family: stripEquipment(n, eq), detail: '' };
}

export const familyName = (name?: string | null, equipment?: string | null) => familyOf(name, equipment).family;
export const familyKey = (name?: string | null, equipment?: string | null) => fold(familyName(name, equipment));

/** Como a variação aparece: equipamento + pegada/ângulo que estava no nome (ex.: "Polia alta · neutra"). */
export function variantLabel(name?: string | null, equipment?: string | null) {
  const eq = String(equipment || '').trim(), { detail } = familyOf(name, equipment);
  if (!detail || fold(eq).includes(fold(detail))) return eq;
  return eq ? `${eq} · ${detail}` : detail;
}

export { fold as foldName };
