const now = new Date();
const timestamps = { createdAt: now, updatedAt: now };

// Níveis e imagens das RN-094, RN-095 e RN-100. Os ids são os de constants/profile.ts do front.
const AVATARS = [
  ['cavaleiro', 'Cavaleiro', 'sem-upgrade/cavaleiro.png'],
  ['goblin', 'Goblin', 'sem-upgrade/goblin.png'],
  ['rei', 'Rei', 'sem-upgrade/rei.png'],
  ['mago', 'Mago', 'sem-upgrade/mago.png'],
  ['fada', 'Fada', 'sem-upgrade/fada.png'],
  ['esqueleto', 'Esqueleto de Manto Negro', 'sem-upgrade/esqueloMantoNegro.png'],
  ['elfo', 'Elfo', 'sem-upgrade/elfo.png'],
  ['cavaleiro-dourado', 'Cavaleiro Dourado', 'com-upgrade/cavaleiroDourado.png'],
  ['goblin-terno', 'Goblin de Terno', 'com-upgrade/goblinTerno.png'],
  ['rei-roupa-nova', 'Rei de Roupa Nova', 'com-upgrade/reiRoupaNova.png'],
  ['mago-estrelas', 'Mago de Estrelas', 'com-upgrade/magoEstrelas.png'],
  ['fada-flores', 'Fada das Flores', 'com-upgrade/fadaFlores.png'],
  ['esqueleto-upgrade', 'Esqueleto', 'com-upgrade/esqueleto.png'],
  ['elfo-manto-branco', 'Elfo de Manto Branco', 'com-upgrade/elfoMantoBranco.png'],
];

const BACKGROUNDS = [
  ['fundo-cavaleiro', 'Fundo do Cavaleiro', 'Cavaleiro', 'cenarioCavaleiro.png'],
  ['fundo-goblin', 'Fundo do Goblin', 'Goblin', 'cenarioGoblin.png'],
  ['fundo-mago', 'Fundo do Mago', 'Mago', 'cenarioMago.png'],
  ['fundo-fada', 'Fundo da Fada', 'Fada', 'cenarioFada.png'],
  ['fundo-esqueleto', 'Fundo do Esqueleto', 'Esqueleto', 'cenarioEsqueleto.png'],
  ['fundo-elfo', 'Fundo do Elfo', 'Elfo', 'cenarioElfo.png'],
  ['fundo-rei', 'Fundo do Rei', 'Rei', 'cenarioRei.png'],
];

const FIRST_BACKGROUND_LEVEL = 14;
const UPGRADED_FROM_LEVEL = 7;

module.exports = {
  async up(queryInterface) {
    await queryInterface.bulkInsert(
      'avatars',
      AVATARS.map(([id, name, imageKey], level) => ({
        id,
        name,
        imageKey,
        upgraded: level >= UPGRADED_FROM_LEVEL,
        requiredLevel: level,
        ...timestamps,
      })),
    );
    await queryInterface.bulkInsert(
      'backgrounds',
      BACKGROUNDS.map(([id, name, character, imageKey], index) => ({
        id,
        name,
        character,
        imageKey,
        requiredLevel: FIRST_BACKGROUND_LEVEL + index,
        ...timestamps,
      })),
    );
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('backgrounds', null, {});
    await queryInterface.bulkDelete('avatars', null, {});
  },
};
