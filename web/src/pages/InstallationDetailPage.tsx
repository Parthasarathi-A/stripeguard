import { useParams } from "react-router-dom"

export default function InstallationDetailPage() {
  const { id } = useParams()
  return (
    <div>
      <h2 className="text-2xl font-bold mb-2">Installation {id}</h2>
      <p className="text-muted-foreground">
        Scan + migration history for this installation.
      </p>
    </div>
  )
}