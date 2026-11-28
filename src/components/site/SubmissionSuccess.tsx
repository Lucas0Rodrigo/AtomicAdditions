import { CheckCircle2, Copy } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { useToast } from '@/components/ui/Toast'

interface Props {
  heading: string
  idLabel: string
  reference: string
  again: string
  note: string
  onAgain: () => void
}

export function SubmissionSuccess({ heading, idLabel, reference, again, note, onAgain }: Props) {
  const toast = useToast()
  async function copy() {
    try {
      await navigator.clipboard.writeText(reference)
      toast.success('ID copied to the clipboard.')
    } catch {
      toast.error('Could not copy automatically. Select the ID and copy it manually.')
    }
  }
  return (
    <div role="status" className="py-6 text-center sm:py-10">
      <CheckCircle2 className="mx-auto h-10 w-10 text-mint" aria-hidden />
      <h3 className="mt-4 font-display text-3xl font-semibold">{heading}</h3>
      <p className="mt-5 text-sm text-fg-dim">{idLabel}</p>
      <p className="mt-1 select-all font-mono text-2xl tracking-wide text-accent-strong">{reference}</p>
      <div className="mt-3">
        <Button small variant="ghost" icon={<Copy className="h-3.5 w-3.5" />} onClick={() => void copy()}>Copy ID</Button>
      </div>
      <p className="mx-auto mt-4 max-w-sm text-[14px] leading-relaxed text-fg-faint">{note}</p>
      <div className="mt-7"><Button onClick={onAgain}>{again}</Button></div>
    </div>
  )
}
