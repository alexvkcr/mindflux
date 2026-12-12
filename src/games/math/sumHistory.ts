export function buildSumHistory(sequence: readonly number[]) {
  let total = 0;
  return sequence.map(value => {
    const previous = total;
    total += value;
    return { previous, value, total };
  });
}
