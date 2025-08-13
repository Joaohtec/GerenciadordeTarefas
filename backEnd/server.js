// ============================================================================
// SEÇÃO 1 — DEPENDÊNCIAS E CONFIGURAÇÃO BÁSICA
// ============================================================================

// importa o framework Express para montar a API HTTP
const express = require("express");
// importa o módulo CORS para permitir requisições de origens diferentes
const cors = require("cors");
// importa o módulo de conexão com o banco de dados (mysql2)
const db = require("./db");
// cria uma instância da aplicação Express
const app = express();
// define a porta em que o servidor irá rodar (usa variável de ambiente se existir, senão 3000)
const port = process.env.PORT || 3000;

// ============================================================================
// SEÇÃO 2 — MIDDLEWARES GLOBAIS
// ============================================================================

// aplica o middleware de CORS para todas as rotas
app.use(cors());
// aplica o middleware para que o Express interprete JSON no corpo das requisições
app.use(express.json());

// ============================================================================
// SEÇÃO 3 — FUNÇÕES UTILITÁRIAS
// ============================================================================

// Função parseId: valida e converte o parâmetro de ID vindo da URL
function parseId(idParam) {
  const id = Number(idParam); // converte o valor para Number
  // retorna o ID se for um número inteiro positivo; caso contrário, retorna null
  return Number.isInteger(id) && id > 0 ? id : null;
}

// Função toBit: converte valores "truthy" para 1 e "falsy" para 0 (útil para campo TINYINT)
function toBit(value) {
  // aceita booleano, número 1 ou string "1" como verdadeiro; qualquer outro valor é considerado falso
  return value === true || value === 1 || value === "1" ? 1 : 0;
}

// Função mapRow: normaliza uma linha vinda do banco de dados para o formato da API
function mapRow(row) {
  return {
    id: row.id, // mantém o id como número
    title: row.title, // mantém o título como string
    description: row.description ?? "", // se description for null, substitui por string vazia
    completed: !!row.completed, // converte 0/1 em booleano (false/true)
  };
}

// ============================================================================
// SEÇÃO 4 — ROTAS: READ (LISTAR E OBTER)
// ============================================================================

// ---- GET /tasks ---- lista todas as tarefas
app.get("/tasks", (req, res) => {
  // executa uma consulta simples buscando todos os campos relevantes
  db.query(
    "SELECT id, title, description, completed FROM tasks",
    (err, results) => {
      // se houve erro no banco, retorna 500
      if (err) return res.status(500).json({ error: err.message });
      // mapeia cada linha com mapRow e devolve JSON
      return res.json(results.map(mapRow));
    }
  );
});

// ---- GET /tasks/:id ---- obtém uma tarefa por ID
app.get("/tasks/:id", (req, res) => {
  const id = parseId(req.params.id); // normaliza o id
  if (!id) return res.status(400).json({ error: "id inválido" }); // se inválido, retorna 400

  // consulta parametrizada (evita SQL injection)
  db.query(
    "SELECT id, title, description, completed FROM tasks WHERE id = ?",
    [id],
    (err, results) => {
      if (err) return res.status(500).json({ error: err.message }); // erro de banco
      if (results.length === 0)
        return res.status(404).json({ error: "tarefa não encontrada" }); // se nada encontrado, 404
      // retorna a primeira linha encontrada normalizada
      return res.json(mapRow(results[0]));
    }
  );
});

// ============================================================================
// SEÇÃO 5 — ROTAS: CREATE (CRIAR)
// ============================================================================

// ---- POST /tasks ---- cria uma nova tarefa
app.post("/tasks", (req, res) => {
  // extrai os campos do corpo da requisição (title, description, completed)
  let { title, description, completed } = req.body;

  // valida que title é uma string não vazia
  if (typeof title !== "string" || title.trim() === "") {
    return res.status(400).json({ error: "title é obrigatório" });
  }

  // se description não for string, define como string vazia
  if (typeof description !== "string") {
    description = "";
  }

  // normaliza completed para 0 ou 1 (bit)
  const completedBit = toBit(completed);

  // realiza o INSERT na tabela tasks (title, description, completed)
  db.query(
    "INSERT INTO tasks (title, description, completed) VALUES (?, ?, ?)",
    [title.trim(), description, completedBit],
    (err, results) => {
      if (err) return res.status(500).json({ error: err.message }); // erro de banco
      // responde com status 201 (Created) e retorna a tarefa criada
      return res.status(201).json({
        id: results.insertId, // id gerado pelo banco
        title: title.trim(), // título sem espaços nas extremidades
        description, // descrição normalizada
        completed: !!completedBit, // bit convertido para booleano
      });
    }
  );
});

// ============================================================================
// SEÇÃO 6 — ROTAS: UPDATE TOTAL (PUT)
// ============================================================================

// ---- PUT /tasks/:id ---- substitui todos os campos de uma tarefa
app.put("/tasks/:id", (req, res) => {
  const id = parseId(req.params.id); // normaliza o id
  if (!id) return res.status(400).json({ error: "id inválido" });

  // extrai title, description e completed do corpo
  let { title, description, completed } = req.body;

  // valida que title existe e não é vazio
  if (typeof title !== "string" || title.trim() === "") {
    return res.status(400).json({ error: "title é obrigatório" });
  }
  // valida que description é uma string
  if (typeof description !== "string") {
    return res.status(400).json({ error: "description é obrigatório" });
  }

  // normaliza completed para 0/1
  const completedBit = toBit(completed);

  // executa o UPDATE na tarefa, substituindo todos os campos
  db.query(
    "UPDATE tasks SET title = ?, description = ?, completed = ? WHERE id = ?",
    [title.trim(), description, completedBit, id],
    (err, results) => {
      if (err) return res.status(500).json({ error: err.message });
      // se nenhuma linha foi atualizada, o id não existe
      if (results.affectedRows === 0) {
        return res.status(404).json({ error: "tarefa não encontrada" });
      }
      // busca novamente a tarefa atualizada para devolver ao cliente
      db.query(
        "SELECT id, title, description, completed FROM tasks WHERE id = ?",
        [id],
        (e2, rows) => {
          if (e2) return res.status(500).json({ error: e2.message });
          return res.json(mapRow(rows[0]));
        }
      );
    }
  );
});

// ============================================================================
// SEÇÃO 7 — ROTAS: UPDATE PARCIAL (PATCH)
// ============================================================================

// ---- PATCH /tasks/:id ---- atualiza apenas os campos fornecidos
app.patch("/tasks/:id", (req, res) => {
  const id = parseId(req.params.id); // normaliza o id
  if (!id) return res.status(400).json({ error: "id inválido" });

  // arrays para montar dinamicamente o SET e os valores
  const fields = [];
  const values = [];

  // se title veio e é string
  if (typeof req.body.title === "string") {
    const t = req.body.title.trim(); // remove espaços
    if (t === "") {
      return res.status(400).json({ error: "title não pode ser vazio" });
    }
    fields.push("title = ?");
    values.push(t);
  }

  // se description veio e é string
  if (typeof req.body.description === "string") {
    fields.push("description = ?");
    values.push(req.body.description);
  }

  // se completed foi enviado (de qualquer tipo)
  if (typeof req.body.completed !== "undefined") {
    fields.push("completed = ?");
    values.push(toBit(req.body.completed)); // normaliza para 0/1
  }

  // se nenhum campo válido foi enviado, retorna erro 400
  if (fields.length === 0) {
    return res
      .status(400)
      .json({ error: "nenhum campo válido para atualizar" });
  }

  // monta o SQL de forma dinâmica com base nos campos informados
  const sql = `UPDATE tasks SET ${fields.join(", ")} WHERE id = ?`;
  values.push(id); // adiciona o id aos valores

  // executa o UPDATE com campos parciais
  db.query(sql, values, (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    // se nenhuma linha foi afetada, a tarefa não existe
    if (results.affectedRows === 0) {
      return res.status(404).json({ error: "tarefa não encontrada" });
    }
    // busca o registro atualizado para retornar ao cliente
    db.query(
      "SELECT id, title, description, completed FROM tasks WHERE id = ?",
      [id],
      (e2, rows) => {
        if (e2) return res.status(500).json({ error: e2.message });
        return res.json(mapRow(rows[0]));
      }
    );
  });
});

// ============================================================================
// SEÇÃO 8 — ROTAS: DELETE (REMOVER)
// ============================================================================

// ---- DELETE /tasks/:id ---- remove uma tarefa
app.delete("/tasks/:id", (req, res) => {
  const id = parseId(req.params.id); // normaliza o id
  if (!id) return res.status(400).json({ error: "id inválido" });

  // executa o DELETE na tabela tasks pelo id
  db.query("DELETE FROM tasks WHERE id = ?", [id], (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    // se nenhuma linha foi removida, a tarefa não existe
    if (results.affectedRows === 0) {
      return res.status(404).json({ error: "tarefa não encontrada" });
    }
    // devolve status 204 (No Content) em caso de sucesso
    return res.status(204).send();
  });
});

// ============================================================================
// SEÇÃO 9 — INICIALIZAÇÃO DO SERVIDOR
// ============================================================================

// inicializa o servidor HTTP escutando na porta configurada
app.listen(port, () => {
  console.log(`API ouvindo em http://localhost:${port}`); // log no console informando a URL
});
