// Listas usadas pelo menu, pela janela de configurações e pelo jogo.
const CATALOG = {
  max: 6,
  breeds: [['comum', 'Vira-lata'], ['persa', 'Persa'], ['siames', 'Siamês'], ['mainecoon', 'Maine Coon'], ['sphynx', 'Sphynx'], ['munchkin', 'Munchkin'], ['fold', 'Scottish Fold']],
  coats: [['laranja', 'Laranja tigrado'], ['cinza', 'Cinza tigrado'], ['preto', 'Preto'], ['frajola', 'Frajola'], ['siames', 'Pontas escuras'], ['tricolor', 'Tricolor'],
    ['branco', 'Branco, um olho de cada cor'], ['azul', 'Azul acinzentado'], ['pintado', 'Pintado dourado'], ['chocolate', 'Chocolate'], ['creme', 'Creme'], ['rosado', 'Rosado']],
  toys: [['ball', 'Bolinha'], ['laser', 'Laser'], ['rat', 'Ratinho de corda'], ['wand', 'Varinha com pena'], ['yarn', 'Novelo'], ['fish', 'Peixe'], ['mug', 'Caneca'], ['plant', 'Vaso']],
  moods: [['brincalhao', 'Brincalhão', 'Corre atrás de tudo e nunca cansa do laser.'], ['dorminhoco', 'Dorminhoco', 'Cochila em qualquer canto e amassa pãozinho.'],
    ['carinhoso', 'Carinhoso', 'Segue o mouse, lambe e dá cabeçadas nos outros.'], ['aventureiro', 'Aventureiro', 'Escala janelas, anda na roda-gigante e passeia pelos monitores.'],
    ['arteiro', 'Arteiro', 'Derruba canecas e os números do 2027, rouba brinquedos.'], ['timido', 'Tímido', 'Prefere assistir de longe e se esconder na caixa.']],
  names: ['Mingau', 'Paçoca', 'Frida', 'Tapioca', 'Nino', 'Amora', 'Farofa', 'Pipoca', 'Biscoito', 'Jujuba', 'Salem', 'Canela'],
};
if (typeof module !== 'undefined') module.exports = CATALOG;
