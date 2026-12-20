import test from 'node:test';
import assert from 'node:assert/strict';
import { pictures, twin, pictureAt } from '../client/js/mirror.js';

test('reflection across either seam works in both directions', () => {
  assert.equal(twin(0, 'right'), 5);
  assert.equal(twin(11, 'left'), 6);
  assert.equal(twin(2, 'bottom'), 32);
  assert.equal(twin(23, 'bottom'), 17);
  for (const { side } of pictures) {
    for (let i = 0; i < 36; i++) {
      const j = twin(i, side);
      assert.notEqual(j, i);
      assert.equal(twin(j, side), i);
    }
  }
});

for (const picture of pictures) {
  test(picture.title + ' can be finished one missing tile at a time', () => {
    const { gaps, side } = picture;
    let board = pictureAt(picture, 0);
    for (const [step, target] of gaps.entries()) {
      const col = target % 6;
      assert.ok(side === 'bottom' ? target >= 18 : side === 'right' ? col >= 3 : col < 3);
      const source = twin(target, side);
      assert.equal(board[target], '.');
      assert.match(board[source], /^[gswf]$/);
      board[target] = board[source];
      assert.deepEqual(pictureAt(picture, step + 1), board);
    }
    board.forEach((block, i) => assert.equal(block, board[twin(i, side)]));
  });
}
