// 녹음 저장소. v1은 브라우저 IndexedDB에만 저장해요.
// 나중에 로그인이 생기면 같은 모양(list/get/add/update/remove)의 서버 저장소로 바꿔 끼우면 돼요.
const DB = 'karaokeng', STORE = 'recordings', VER = 1;
let dbP = null;
function open() {
  return (dbP ||= new Promise((res, rej) => {
    const r = indexedDB.open(DB, VER);
    r.onupgradeneeded = () => {
      const s = r.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
      s.createIndex('createdAt', 'createdAt');
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }));
}
async function tx(mode, fn) {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction(STORE, mode), s = t.objectStore(STORE);
    const req = fn(s);
    t.oncomplete = () => res(req?.result);
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error || new Error('저장 공간이 부족할 수 있어요.'));
  });
}
export const recordings = {
  list: async () => (await tx('readonly', s => s.getAll())).sort((a, b) => b.createdAt - a.createdAt),
  get: id => tx('readonly', s => s.get(id)),
  add: rec => tx('readwrite', s => s.add(rec)),
  update: rec => tx('readwrite', s => s.put(rec)),
  remove: id => tx('readwrite', s => s.delete(id)),
};
