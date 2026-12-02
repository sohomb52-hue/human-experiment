import { useEffect, useState } from "react";
function useTabVisibility() {
  const [hidden, setHidden] = useState(
    () => typeof document !== "undefined" ? document.hidden : false
  );
  useEffect(() => {
    if (typeof document === "undefined") return;
    const handleVisibility = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, []);
  return hidden;
}
export {
  useTabVisibility
};
