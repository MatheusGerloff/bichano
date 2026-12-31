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
  // Ajustes da roda-gigante: [chave, título, dica, padrão, [[valor, rótulo]...]]
  wheel: [
    ['wheelSize', 'Tamanho', '', 'half', [['small', 'Pequena'], ['half', 'Até a metade da tela'], ['big', 'Bem grande']]],
    ['wheelPos', 'Lugar na tela', 'Também dá para arrastar a roda com o mouse.', 'right', [['left', 'Esquerda'], ['center', 'Centro'], ['right', 'Direita'], ['free', 'Onde eu soltei']]],
    ['wheelSpin', 'Quando gira', 'Girando o tempo todo, gasta mais processador.', 'some', [['cats', 'Só com gatos nela'], ['some', 'Com gatos e de vez em quando'], ['always', 'O tempo todo']]],
    ['wheelSpeed', 'Velocidade', '', 'normal', [['slow', 'Devagar'], ['normal', 'Normal'], ['fast', 'Rápida']]],
    ['wheelCats', 'Vontade de passear', 'Quantas vezes os gatos vão para a roda.', 'normal', [['low', 'Pouca'], ['normal', 'Normal'], ['high', 'Muita']]],
    ['lightColor', 'Cor das luzes', '', 'color', [['color', 'Coloridas'], ['gold', 'Douradas'], ['white', 'Brancas'], ['ice', 'Azul e branco'], ['pink', 'Rosa e roxo']]],
    ['lightMode', 'Pisca-pisca', '', 'normal', [['slow', 'Devagar'], ['normal', 'Normal'], ['fast', 'Rápido'], ['on', 'Sempre aceso']]],
    ['lightAmount', 'Quantidade de luzes', '', 'normal', [['few', 'Poucas'], ['normal', 'Normal'], ['many', 'Muitas']]],
    ['lightGlow', 'Brilho', '', 'normal', [['soft', 'Suave'], ['normal', 'Normal'], ['strong', 'Forte']]],
    ['numStyle', 'Estilo do 2027', '', 'gold', [['gold', 'Dourado'], ['neon', 'Neon'], ['color', 'Colorido']]],
    ['numBack', 'Repor o que caiu', 'Números e luzes voltam sozinhos ao lugar.', 3, [[1, 'Após 1 minuto'], [3, 'Após 3 minutos'], [10, 'Após 10 minutos'], [0, 'Só quando eu arrumar']]],
  ],
  names: ['Mingau', 'Paçoca', 'Frida', 'Tapioca', 'Nino', 'Amora', 'Farofa', 'Pipoca', 'Biscoito', 'Jujuba', 'Salem', 'Canela'],
};
if (typeof module !== 'undefined') module.exports = CATALOG;
