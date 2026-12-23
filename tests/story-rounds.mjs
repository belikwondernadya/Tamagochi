import assert from 'node:assert/strict';
import { advanceRound, nextBeat, playTile, roundWon } from '../local/minigames.mjs';

function walk(r, dest) {
  const paths = [[r.pos]];
  const seen = new Set([r.pos]);
  for (const path of paths) {
    const pos = path.at(-1);
    if (pos === dest) {
      for (const step of path.slice(1)) assert.ok(playTile(r, step));
      return;
    }
    for (const i of [pos-1, pos+1, pos-5, pos+5]) {
      if (seen.has(i) || !r.board[i] || r.board[i] === '#' || Math.abs(i%5 - pos%5) > 1) continue;
      if (r.board[i] === 'X' && dest !== i) continue;
      paths.push([...path,i]);
      seen.add(i);
    }
  }
  assert.fail('No route to ' + dest);
}

// Trace a path using only the visible tile shapes, then turn each pipe into place.
function water(r) {
  const directions = [-4,1,4,-1];
  function pathFrom(pos, incoming, seen) {
    if (pos === 15) return r.pipes[pos] === incoming ? [] : null;
    const original = r.pipes[pos];
    let ports = original;
    for (let turns = 0; turns < (r.fixed.includes(pos) ? 1 : 4); turns++) {
      const exit = ports ^ incoming;
      const d = directions.findIndex((_, i) => (1 << i) === exit);
      const next = pos + directions[d];
      if (d >= 0 && !seen.includes(next) && r.pipes[next] && Math.abs(next%4-pos%4) <= 1) {
        const path = pathFrom(next, 1 << ((d+2)%4), [...seen,pos]);
        if (path) return [...Array(turns).fill(pos), ...path];
      }
      ports = ((ports << 1) & 15) | (ports >> 3);
    }
    return null;
  }
  const route = pathFrom(0,0,[]);
  assert.ok(route);
  for (const tile of route) {
    if (roundWon(r)) break;
    assert.ok(playTile(r,tile));
  }
  assert.ok(r.wet.includes(15));
}

export function winStory(r) {
  assert.ok(!roundWon(r));
  switch (r.kind) {
    case 'bird':
      playTile(r, r.birds.indexOf(r.target ^ 1));
      assert.equal(r.reaction, 'sad');
      for (let i=0; i<4 && !roundWon(r); i++) {
        assert.equal(new Set(r.birds).size, 9);
        assert.ok(playTile(r, r.birds.indexOf(r.target)));
        assert.equal(r.reaction, 'happy');
        assert.equal(playTile(r, 1), false);
        advanceRound(r);
      }
      break;
    case 'scarf':
      playTile(r, (r.pattern[r.gaps[r.score]] + 1) % 3);
      assert.equal(r.reaction, 'sad');
      for (const gap of r.gaps.slice(r.score)) {
        const mirrored = gap + 6 - 2 * (gap % 7);
        assert.ok(!r.gaps.includes(mirrored));
        assert.ok(playTile(r, r.pattern[mirrored]));
        assert.equal(r.reaction, 'happy');
      }
      break;
    case 'rug':
      playTile(r, r.board.indexOf('X'));
      assert.equal(r.reaction, 'sad');
      r.board.forEach((v,i) => { if (v === '*' && !r.collected.includes(i)) walk(r, i); });
      walk(r, r.board.indexOf('X'));
      assert.equal(r.collected.length, 3);
      break;
    case 'breakfast':
      assert.ok(playTile(r,0));
      assert.equal(r.reaction, 'sad');
      assert.ok(!playTile(r,0));
      for (let i=0; i<18 && !roundWon(r); i++) {
        assert.ok(nextBeat(r));
        advanceRound(r);
        if (r.belt[1] === r.target) assert.ok(playTile(r,0));
      }
      break;
    case 'flower':
      assert.equal(playTile(r, 0), false);
      assert.equal(playTile(r, 15), false);
      water(r);
      break;
    default: assert.fail(r.kind);
  }
  assert.ok(roundWon(r));
}
