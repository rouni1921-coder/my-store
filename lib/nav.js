// سجل الشاشات: كل شاشة جديدة تُضاف لسجل المتصفح، فيرجع زر الهاتف أو إيماءته للشاشة السابقة
export const HOME = { tab: "home", search: "", sub: "" };

export const readView = () => history.state?.view || HOME;
export const depth = () => history.state?.depth || 0;

export function pushView(view) {
  const now = readView();
  if (now.tab === view.tab && now.search === view.search && now.sub === view.sub) return false;
  history.pushState({ ...history.state, view, depth: depth() + 1 }, "");
  return true;
}
