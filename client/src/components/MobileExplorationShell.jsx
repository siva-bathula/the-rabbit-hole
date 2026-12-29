/** Graph-phase body — positioned canvas for absolute graph + zoom controls (header lives in App). */
export default function MobileExplorationShell({ children }) {
  return (
    <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden">
      {children}
    </div>
  );
}