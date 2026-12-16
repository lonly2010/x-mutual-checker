const assert = require('assert');
const Age = require('../x-mutual-checker/follow-age.js');

const day = 24 * 60 * 60 * 1000;
const t0 = Date.UTC(2026, 11, 9, 9, 19);
const t1 = t0 + 12 * day + 3 * 60 * 60 * 1000;

function user(id, followedBy) {
  return { id, screen_name: 'u' + id, name: 'N' + id, followers: 10, followedBy, blue: true };
}

const first = Age.mergeNonFollowback([], [user('a', false), user('b', false), user('c', true)], t0, false, 0);
assert.deepStrictEqual(first.map((u) => u.id), ['a', 'b']);
assert.strictEqual(first[0].firstSeenAt, t0);
assert.strictEqual(first[1].firstSeenAt, t0);

const second = Age.mergeNonFollowback(
  first,
  [user('a', false), user('b', true), user('d', false)],
  t1,
  false,
  t0
);
assert.deepStrictEqual(second.map((u) => u.id), ['a', 'd']);
assert.strictEqual(second[0].firstSeenAt, t0, 'still listed keeps the first scan time');
assert.strictEqual(second[1].firstSeenAt, t1, 'new account starts at this scan');
assert.strictEqual(Age.observeDays(second[0].firstSeenAt, t1), 12);
assert.strictEqual(Age.observeLabel(second[0].firstSeenAt, t1), '未回关第13天');

const again = Age.mergeNonFollowback(second, [user('b', false)], t1 + day, false, t0, ['b']);
assert.ok(!again.some((u) => u.id === 'b'), 'someone who followed back and then unfollowed stays out of the not-follow-back list');

const legacy = [{ id: 'a', name: 'Old' }, { id: 'b', name: 'Kept', firstSeenAt: t0 - day }];
assert.strictEqual(Age.backfillFirstSeen(legacy, t0), true);
assert.strictEqual(legacy[0].firstSeenAt, t0);
assert.strictEqual(legacy[1].firstSeenAt, t0 - day);
assert.strictEqual(Age.backfillFirstSeen(legacy, t0), false);
assert.strictEqual(Age.backfillFirstSeen([{ id: 'a' }], 0), false);

const partialPrev = [
  { id: 'a', name: 'A', firstSeenAt: t0, followers: 1 },
  { id: 'b', name: 'B', firstSeenAt: t0, followers: 2 },
];
const partial = Age.mergeNonFollowback(partialPrev, [user('a', false)], t1, true, t0);
assert.deepStrictEqual(partial.map((u) => u.id), ['b', 'a']);
assert.strictEqual(partial[0].firstSeenAt, t0);
assert.strictEqual(partial[0].name, 'B');
assert.strictEqual(partial[1].firstSeenAt, t0);
assert.strictEqual(partial[1].followers, 10, 'seen account takes the new profile fields');

assert.strictEqual(Age.observeDays(t0, t0 + day - 1), 0);
assert.strictEqual(Age.observeLabel(t0, t0 + day - 1), '未回关第1天');
assert.strictEqual(Age.observeLabel(t0, t0 + day), '未回关第2天');
assert.strictEqual(Age.observeDays(t0, t0 + 12 * day + 23 * 60 * 60 * 1000), 12);
assert.strictEqual(Age.observeDays(t0, t0 - 1000), 0);

const non1 = Age.mergeNonFollowback([], [user('a', false), user('b', false), user('c', true)], t0, false, 0);
const back1 = Age.mergeFollowedBack([], [], [user('a', false), user('b', false), user('c', true)], t0, false);
assert.deepStrictEqual(back1, [], 'people who already follow back on the first scan stay out');

const users2 = [user('a', false), user('b', true), user('c', true)];
const back2 = Age.mergeFollowedBack(non1, back1, users2, t1, false);
assert.deepStrictEqual(back2.map((u) => u.id), ['b']);
assert.strictEqual(back2[0].firstSeenAt, t0);
assert.strictEqual(back2[0].followedBackAt, t1);
const non2 = Age.mergeNonFollowback(non1, users2, t1, false, t0);
assert.deepStrictEqual(non2.map((u) => u.id), ['a']);

const back3 = Age.mergeFollowedBack(non2, back2, [user('b', true), user('a', false)], t1 + day, false);
assert.strictEqual(back3[0].followedBackAt, t1, 'a later scan does not reset the follow-back time');

const back4 = Age.mergeFollowedBack(non2, back3, [user('b', false)], t1 + 2 * day, false);
assert.deepStrictEqual(back4, []);
const non4 = Age.mergeNonFollowback(non2, [user('b', false)], t1 + 2 * day, false, t0, ['b']);
assert.deepStrictEqual(non4, []);

const backKeepTime = Age.mergeFollowedBack(non2, back2, [user('b', true)], t1 + day, true);
assert.strictEqual(backKeepTime[0].followedBackAt, t1);

const backPartial = Age.mergeFollowedBack(non2, back2, [user('a', false)], t1 + day, true);
assert.deepStrictEqual(backPartial.map((u) => u.id), ['b']);

const backGone = Age.mergeFollowedBack(non2, back2, [user('a', false)], t1 + day, false);
assert.deepStrictEqual(backGone, [], 'a full scan drops people no longer in the following list');

console.log('follow-age tests passed');
