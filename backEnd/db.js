const mysql = require("mysql2");

const connection = mysql.createConnection({
  host: "localhost",
  user: "root",
  password: "123456",
  database: "tarefas_db",
});

connection.connect((err) => {
  if (err) throw err;
  console.log("conectado ao banco de dados");
});

module.exports = connection;
