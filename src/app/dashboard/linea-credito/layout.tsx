/**
 * Covers the padding and background of the shell: in the design of these pages
 * the cards sit on the page color, and each page carries its own title.
 */
export default function LineaCreditoLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="-m-4 flex min-h-[calc(100dvh-95px)] flex-col bg-background px-4 pt-6 text-foreground lg:-m-6 lg:min-h-dvh lg:px-12 lg:pt-10">
      {children}
    </div>
  )
}
