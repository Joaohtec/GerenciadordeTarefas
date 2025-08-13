// Define a URL base da API. Se o back‑end rodar em outra porta/URL, atualize aqui.
const apiUrl = "http://localhost:3000/tasks";

// Seleciona o formulário onde o usuário cadastra uma tarefa (pelo id)
const form = document.getElementById("task-form");
// Seleciona a <ul> que irá conter a lista de tarefas
const taskList = document.getElementById("task-list");
// Seleciona o campo de texto do título
const titleInput = document.getElementById("title");
// Seleciona o campo de descrição (textarea)
const descInput = document.getElementById("description");

// Quando o documento terminar de carregar, chama a função que busca as tarefas existentes
document.addEventListener("DOMContentLoaded", loadTasks);

// Adiciona um listener para o evento de submissão do formulário
form.addEventListener("submit", async (e) => {
  e.preventDefault(); // evita o comportamento padrão de recarregar a página

  // Obtém os valores digitados pelo usuário e remove espaços no início/fim
  const title = titleInput.value.trim();
  const description = descInput.value.trim();

  // Se o título estiver vazio, não tenta criar a tarefa
  if (!title) return;

  try {
    // Faz uma requisição POST para a API para criar a nova tarefa
    const res = await fetch(apiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, description }), // envia os campos no corpo (JSON)
    });
    // Se a resposta não for bem‑sucedida (status 2xx), lança um erro
    if (!res.ok) throw new Error("Erro ao adicionar tarefa");

    // Limpa o formulário (remove o texto digitado)
    form.reset();
    // Recarrega a lista de tarefas para exibir a recém‑criada
    await loadTasks();
  } catch (err) {
    alert("Erro ao salvar tarefa: " + err.message); // exibe o erro ao usuário
  }
});

// Cria e adiciona um <li> na lista de tarefas para uma tarefa recebida da API
function addTaskToUl(task) {
  const li = document.createElement("li"); // cria um elemento <li>
  li.dataset.id = String(task.id); // armazena o id em data-id
  li.className = task.completed ? "completed" : ""; // aplica classe 'completed' se já estiver concluída
  // Define o HTML interno com título, descrição e botões de ação
  li.innerHTML = `
    <span>${task.title}${
    task.description ? " - " + task.description : ""
  }</span>
    <div>
      <button type="button" data-action="toggle" title="Concluir/Desfazer">✔️</button>
      <button type="button" data-action="delete" title="Excluir">🗑️</button>
    </div>
  `;
  taskList.appendChild(li); // anexa o <li> à lista
}

// Listener para capturar cliques dentro da lista de tarefas (delegação de eventos)
taskList.addEventListener("click", (e) => {
  // Pega o botão mais próximo do elemento clicado
  const btn = e.target.closest("button");
  if (!btn) return; // se não clicou em um botão, sai

  // Pega o <li> ancestral do botão e extrai o id da tarefa
  const li = btn.closest("li");
  const id = li?.dataset.id;
  if (!id) return; // se não houver id, sai

  // Verifica qual ação o botão executa (toggle ou delete)
  const action = btn.getAttribute("data-action");
  if (action === "toggle") {
    // Verifica o estado atual e chama toggleComplete invertendo completed
    const completed = li.classList.contains("completed");
    toggleComplete(id, completed);
  } else if (action === "delete") {
    // Chama deleteTask para excluir a tarefa
    deleteTask(id);
  }
});

// Função que obtém todas as tarefas da API e as exibe
async function loadTasks() {
  try {
    const res = await fetch(apiUrl); // requisição GET simples
    if (!res.ok) throw new Error("Erro ao carregar tarefas");
    const tasks = await res.json(); // converte o JSON da resposta em array de tarefas
    taskList.innerHTML = ""; // limpa a lista atual
    tasks.forEach(addTaskToUl); // adiciona cada tarefa à lista
  } catch (err) {
    alert("Erro ao carregar tarefas: " + err.message);
  }
}

// Alterna o campo 'completed' de uma tarefa (concluir ou desfazer)
async function toggleComplete(id, completed) {
  try {
    // Aqui utilizamos PATCH, enviando apenas o campo completed invertido
    const res = await fetch(`${apiUrl}/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ completed: !completed }),
    });
    if (!res.ok) throw new Error("Falha ao atualizar");

    // Atualiza imediatamente a classe no DOM para refletir o novo estado
    const li = taskList.querySelector(`li[data-id="${id}"]`);
    if (li) li.classList.toggle("completed", !completed);
  } catch (err) {
    alert("Erro ao marcar como concluída: " + err.message);
  }
}

// Exclui uma tarefa pelo ID
async function deleteTask(id) {
  try {
    const res = await fetch(`${apiUrl}/${id}`, { method: "DELETE" });
    // res.ok cobre todos os status 2xx, inclusive 204 (No Content)
    if (!res.ok) throw new Error("Falha ao excluir");
    // Recarrega a lista após exclusão bem‑sucedida
    await loadTasks();
  } catch (err) {
    alert("Erro ao excluir tarefa: " + err.message);
  }
}
