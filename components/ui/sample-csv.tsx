import Link from "next/link";

interface SampleCsvProps {
  /** File name under public/samples. */
  fileName: string;
  /** What each column holds, in the order the importer reads them. */
  columns: string[];
}

/**
 * Describes an import's columns and links to a sample to fill out. Importers
 * read columns by position and treat every row as data, so samples must not
 * have a header row.
 */
export function SampleCsv({ fileName, columns }: SampleCsvProps) {
  return (
    <div className="mb-4 text-sm">
      <p>Columns, in order: {columns.join(", ")}.</p>
      <p>
        Do not add a header row. Replace the example rows with your own; every
        row is imported.
      </p>
      <Link
        href={`/samples/${fileName}`}
        download={fileName}
        prefetch={false}
        className="underline hover:text-gwgreen"
      >
        Download sample CSV
      </Link>
    </div>
  );
}
