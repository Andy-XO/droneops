/** The page heading, with its browser tab title and main actions. */
export const PageHeader = ({ title, children }) => (
  <header className="page-header">
    <title>{`${title} | DroneOps`}</title>
    <h1>{title}</h1>
    {children && <div className="actions">{children}</div>}
  </header>
);
