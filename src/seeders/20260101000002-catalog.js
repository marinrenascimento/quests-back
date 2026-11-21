const { subjects, topics } = require('./data/mocks.json');
const { normalizeSearch } = require('../utils/normalizeSearch');

module.exports = {
  async up(queryInterface) {
    const now = new Date();
    const timestamps = { createdAt: now, updatedAt: now };
    await queryInterface.bulkInsert(
      'subjects',
      subjects.map((subject) => ({
        ...subject,
        normalizedName: normalizeSearch(subject.name),
        ...timestamps,
      })),
    );
    await queryInterface.bulkInsert(
      'topics',
      topics.map((topic) => ({
        ...topic,
        normalizedName: normalizeSearch(topic.name),
        ...timestamps,
      })),
    );
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('topics', null, {});
    await queryInterface.bulkDelete('subjects', null, {});
  },
};
