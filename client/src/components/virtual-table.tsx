import { useMemo } from 'react';
import { FixedSizeList as List } from 'react-window';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface VirtualTableProps<T> {
  data: T[];
  rowHeight: number;
  height: number;
  columns: Array<{
    key: string;
    header: string;
    width: string;
    render: (item: T, index: number) => React.ReactNode;
  }>;
  className?: string;
}

interface RowProps<T> {
  index: number;
  style: React.CSSProperties;
  data: {
    items: T[];
    columns: VirtualTableProps<T>['columns'];
  };
}

function VirtualRow<T>({ index, style, data }: RowProps<T>) {
  const item = data.items[index];
  
  return (
    <div style={style}>
      <TableRow className="border-b">
        {data.columns.map((column) => (
          <TableCell 
            key={column.key} 
            style={{ width: column.width }}
            className="px-4 py-3"
          >
            {column.render(item, index)}
          </TableCell>
        ))}
      </TableRow>
    </div>
  );
}

export function VirtualTable<T>({ 
  data, 
  rowHeight, 
  height, 
  columns, 
  className 
}: VirtualTableProps<T>) {
  const itemData = useMemo(() => ({
    items: data,
    columns
  }), [data, columns]);

  return (
    <div className={className}>
      <Table>
        <TableHeader>
          <TableRow>
            {columns.map((column) => (
              <TableHead 
                key={column.key}
                style={{ width: column.width }}
                className="px-4 py-3 font-medium"
              >
                {column.header}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
      </Table>
      
      <div style={{ height }}>
        <List
          height={height}
          itemCount={data.length}
          itemSize={rowHeight}
          itemData={itemData}
          overscanCount={5}
        >
          {VirtualRow}
        </List>
      </div>
    </div>
  );
}