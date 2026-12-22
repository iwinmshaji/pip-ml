export const bag = (items, rand = Math.random) => {
  let queue = []
  return () => {
    if (!queue.length) {
      queue = [...items]
      for (let i = queue.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1))
        ;[queue[i], queue[j]] = [queue[j], queue[i]]
      }
    }
    return queue.pop()
  }
}
