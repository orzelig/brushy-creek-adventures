// Three small groups, from counting on one hand to filling a ten-frame.
export function duckPonds(random = Math.random) {
  return [4, 6, 9].map((min, i) => ({
    target: min + Math.floor(random() * (i === 1 ? 3 : 2)),
    start: 1 + i + Math.floor(random() * (2 + i)),
  }));
}

export function pondClue(target, count) {
  const n = Math.abs(target - count);
  if (!n) return 'Ready? Tap Check.';
  return count < target ? `Add ${n} more. Look for the rings.`
    : `Take away ${n}. Try the minus button.`;
}

// Each story shows a different part of the same idea: two groups make a whole.
export function pondStories(random = Math.random) {
  return [4 + Math.floor(random() * 3), 8, 10].map((total, i) => {
    const away = 2 + Math.floor(random() * (i + 2)), here = total - away;
    const answer = [total, here, away][i];
    const first = Math.min(8, answer - Math.floor(random() * 3));
    return {
      total, here, answer, choices: [first, first + 1, first + 2],
      question: [
        `${here} ${here === 1 ? 'duck meets' : 'ducks meet'} ${away} more. How many now?`,
        `${total} ducks. ${away} swim home. How many stay?`,
        `${total} ducks. Only ${here} stay. How many swam home?`,
      ][i],
      clue: [
        `Count both groups. Add ${here} and ${away}.`,
        `Count who stayed. Try ${total} minus ${away}.`,
        `Count the bright trails. Try ${total} minus ${here}.`,
      ][i],
      equation: [`${here} + ${away} = ${total}`, `${total} − ${away} = ${here}`, `${total} − ${here} = ${away}`][i],
    };
  });
}

export function initSums(resetControls, sound) {
  const $ = id => document.getElementById(id);
  const book = $('duckMath'), pond = $('duckGroup'), check = $('duckCheck');
  const plus = $('duckPlus'), minus = $('duckMinus'), clue = $('duckClue');
  const water = $('duckPond'), cells = [];
  for (let i = 0; i < 10; i++) {
    const duck = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    duck.setAttribute('x', 10 + i % 5 * 92);
    duck.setAttribute('y', i < 5 ? 54 : 128);
    pond.append(duck);
    cells.push(duck);
  }
  const answers = $('duckAnswers');
  let rounds, index, count, solved, hint, credit, credited;

  function storyMode(on) {
    book.classList.toggle('stories', on);
    $('duckTitle').textContent = on ? 'Pond stories' : 'Duckling math';
    book.querySelector('.duckControls').hidden = on;
    answers.hidden = !on;
    $('duckRound').hidden = on;
    water.disabled = on;
    water.setAttribute('aria-label', on ? 'Duckling picture' : 'Add a duckling to the pond');
  }

  function story() {
    const round = rounds[index];
    $('duckGoal').textContent = round.question;
    clue.textContent = 'Pick a number or ask for a clue.';
    check.textContent = 'Show a clue';
    solved = false;
    cells.forEach((cell, i) => {
      const gone = index > 0 && i >= round.here;
      cell.setAttribute('href', i >= round.total ? '#duckRipple' : gone ? '#duckWake' : '#duckling');
      cell.style.color = i < round.here ? '#fffbee' : '#ffd137';
    });
    answers.replaceChildren();
    for (const n of round.choices) {
      const button = document.createElement('button');
      button.textContent = n;
      button.onclick = () => {
        if (n !== round.answer) {
          clue.textContent = (n < round.answer ? 'Try more. ' : 'Try fewer. ') + round.clue;
          return;
        }
        solved = true;
        button.className = 'right';
        for (const b of answers.children) b.disabled = true;
        clue.textContent = round.equation + ' · You found it!';
        check.textContent = 'Another story';
        check.focus();
        // One scrapbook entry for the story spot, however many stories are read.
        if (!credited) { credited = true; credit(); } else sound('win');
      };
      answers.append(button);
    }
    $('duckGoal').focus();
  }


  function paint() {
    const { start, target } = rounds[index];
    cells.forEach((cell, i) => {
      const ring = hint && i < target;
      cell.setAttribute('href', i < count ? '#duckling' : ring ? '#duckRing' : '#duckRipple');
      cell.style.color = i < start ? '#fffbee' : '#ffd137';
    });
    $('duckSum').textContent = `${start} + ${count - start} = ${count}`;
    const focused = document.activeElement;
    minus.disabled = solved || count === start;
    water.disabled = plus.disabled = solved || count === cells.length;
    if (focused === minus && minus.disabled) plus.focus();
    if ((focused === water || focused === plus) && plus.disabled) check.focus();
    if (solved) clue.textContent = index === rounds.length - 1 ? 'You solved all three ponds!' : 'All together!';
    else if (hint || count === cells.length) clue.textContent = pondClue(target, count);
    else clue.textContent = count === start ? 'Tap + or the pond to add a duckling.' : 'Count your group, then tap Check.';
  }

  function showRound() {
    const round = rounds[index];
    count = round.start;
    solved = hint = false;
    $('duckRound').textContent = `${index + 1} of ${rounds.length}`;
    $('duckGoal').textContent = `Make a group of ${round.target}.`;
    check.textContent = 'Check';
    paint();
    $('duckGoal').focus();
  }

  water.onclick = plus.onclick = () => { count++; paint(); sound('plop'); };
  minus.onclick = () => { count--; paint(); sound('pop'); };
  $('duckClose').onclick = () => book.close();
  check.onclick = () => {
    if (!answers.hidden) {
      if (!solved) clue.textContent = rounds[index].clue;
      else { rounds = pondStories(); index = (index + 1) % rounds.length; story(); }   // a fresh story of the next kind
      return;
    }
    if (solved) {
      if (++index === rounds.length) book.close();
      else showRound();
      return;
    }
    solved = count === rounds[index].target;
    hint = !solved;
    paint();
    if (!solved) return;
    // The whiteboard has one scrapbook entry, even if all three rounds are played.
    if (index === 0) credit();
    else sound('win');
    check.textContent = index === rounds.length - 1 ? 'Done' : 'Next pond';
  };
  const ponds = onSolve => {
    resetControls();
    credit = onSolve;
    storyMode(false);
    rounds = duckPonds();
    index = 0;
    book.showModal();
    showRound();
  };
  // Pond stories have their own spot (a picture book in the school library):
  // one story at a time, any kind, as many as you like.
  ponds.stories = onSolve => {
    resetControls();
    credit = onSolve;
    credited = false;
    storyMode(true);
    rounds = pondStories();
    index = Math.floor(Math.random() * rounds.length);
    book.showModal();
    story();
  };
  return ponds;
}
