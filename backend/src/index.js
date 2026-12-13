require('dotenv').config();
const app = require('./app');
const { seedDatabase } = require('./db/seed');

const PORT = process.env.PORT || 5000;

seedDatabase();

app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
