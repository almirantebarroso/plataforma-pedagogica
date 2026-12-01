
(function () {
  const renderCadOriginal = renderCad;

  renderCad = function () {
    renderCadOriginal();

    const turmas = sorted(
      db.classes.filter(c => String(c.year) === ANO)
    );

    const lista = turmas.map(c => [
      c.id,
      `${c.name} · ${c.shift} · ${c.year}`
    ]);

    $('controls').insertAdjacentHTML('beforeend', `
      <section class="card" id="gerenciar-turmas">
        <h2>Excluir turma</h2>

        <p class="muted">
          Selecione uma turma para consultar
          a quantidade de alunos cadastrados.
        </p>

        ${select(
          'turmaExclusao',
          'Turma',
          lista,
          '',
          'Selecione a turma'
        )}

        <p id="turma-exclusao-resumo"
           class="muted"></p>

        <label class="check"
               id="turma-exclusao-opcao"
               style="display:none">

          <input type="checkbox"
                 id="turma-excluir-alunos">

          Também excluir todos os estudantes
          desta turma, suas notas, avaliações,
          fichas do conselho e registros
          de conduta.
        </label>

        <div class="actions">
          <button type="button"
                  id="btn-excluir-turma"
                  style="background:#b52e35;color:white"
                  disabled>
            Excluir turma
          </button>
        </div>

        <small>
          Faça um backup antes de excluir.
          A operação não pode ser desfeita pelo site.
        </small>
      </section>
    `);

    const seletor = $('controls').querySelector(
      '[name="turmaExclusao"]'
    );

    const resumo = $('turma-exclusao-resumo');
    const opcao = $('turma-exclusao-opcao');
    const incluirAlunos = $('turma-excluir-alunos');
    const botao = $('btn-excluir-turma');

    function atualizar() {
      const turma = db.classes.find(
        c => c.id === seletor.value
      );

      const quantidade = turma
        ? db.students.filter(
            a => a.classId === turma.id
          ).length
        : 0;

      incluirAlunos.checked = false;

      opcao.style.display =
        turma && quantidade ? 'flex' : 'none';

      resumo.textContent = turma
        ? `${quantidade} estudante(s) cadastrado(s).`
        : '';

      botao.disabled = !turma;
    }

    seletor.addEventListener('change', atualizar);
    atualizar();

    botao.addEventListener('click', async () => {
      if (busy || dirty()) return;

      const turma = db.classes.find(
        c => c.id === seletor.value
      );

      if (!turma) {
        return msg('Selecione uma turma.', true);
      }

      const alunos = db.students.filter(
        a => a.classId === turma.id
      );

      if (alunos.length && !incluirAlunos.checked) {
        return msg(
          'Confirme a exclusão dos alunos ou ' +
          'exclua-os individualmente primeiro.',
          true
        );
      }

      const identificacao =
        `${turma.name} · ${turma.shift} · ${turma.year}`;

      if (!confirm(
        `Excluir ${identificacao}? ` +
        (alunos.length
          ? `Também serão excluídos ${alunos.length} ` +
            'aluno(s) e todos os seus registros.'
          : 'A turma está vazia.') +
        ' Esta ação é irreversível pelo site.'
      )) return;

      if (alunos.length) {
        const resposta = prompt(
          `Para excluir ${identificacao}, ` +
          'digite EXCLUIR:'
        );

        if (resposta !== 'EXCLUIR') {
          return msg('Exclusão cancelada.', true);
        }
      }

      const next = structuredClone(db);
      const ids = new Set(alunos.map(a => a.id));

      next.classes = next.classes.filter(
        c => c.id !== turma.id
      );

      next.students = next.students.filter(
        a => a.classId !== turma.id
      );

      // Remove notas, habilidades e fichas
      for (const nome of ['assessments', 'council']) {
        for (const chave of Object.keys(next[nome] || {})) {
          const pos = chave.indexOf('/');

          if (
            pos !== -1 &&
            ids.has(chave.slice(0, pos))
          ) {
            delete next[nome][chave];
          }
        }
      }

      // Remove registros demonstrativos de conduta
      next.conduct = next.conduct.filter(
        r => !ids.has(r.studentId)
      );

      // Impede recriação de turmas automáticas
      if (
        String(turma.year) === ANO &&
        turma.shift === 'Tarde' &&
        TURMAS.some(
          n => canonTurma(n) === canonTurma(turma.name)
        )
      ) {
        next.turmasExcluidas2026 = [
          ...new Set([
            ...(next.turmasExcluidas2026 || []),
            TURMAS.find(
              n => canonTurma(n) === canonTurma(turma.name)
            )
          ])
        ];
      }

      if (await commit(next)) {
        Object.values(panel).forEach(p => {
          if (p.classId === turma.id) {
            p.classId = '';

            if ('student' in p) {
              p.student = '';
            }
          }
        });

        render();

        msg(
          `✓ Turma ${identificacao} excluída com sucesso.`
        );
      }
    });
  };
})();
