import { useLocation } from "react-router-dom";

/**
 * PageTransition — subtle opacity-only route fade (no transform, so fixed/sticky
 * descendants are never trapped in a containing block and no useEffect double-flash occurs).
 */
function PageTransition({ children }) {
  const location = useLocation();
  return (
    <div key={location.pathname} className="tk-page-enter">
      {children}
    </div>
  );
}

export default PageTransition;
