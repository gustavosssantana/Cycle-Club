import clsx from "clsx";

/**
 * Tabela com rolagem horizontal propria — a pagina nunca rola na
 * horizontal (FRONTEND.md, item 2.5), so a tabela.
 */
export function DataTable({ columns, children }: { columns: string[]; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-control border border-borda">
      <table className="w-full min-w-[640px] border-collapse whitespace-nowrap text-sm">
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column} scope="col" className="bg-raised px-4 py-3.5 text-left text-xs font-normal text-texto-suave">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function DataRow({ children }: { children: React.ReactNode }) {
  return <tr className="border-t border-borda">{children}</tr>;
}

export function DataCell({ children, strong, className }: { children: React.ReactNode; strong?: boolean; className?: string }) {
  return <td className={clsx("px-4 py-4", strong && "font-bold", className)}>{children}</td>;
}
