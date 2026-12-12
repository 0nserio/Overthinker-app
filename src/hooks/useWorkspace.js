import { useCallback, useEffect, useState } from 'react'
import { emptyWorkspace } from '../data/workspaceModel.js'
import { localWorkspace } from '../services/workspace.js'

export function useWorkspace(service = localWorkspace) {
  const [data, setData] = useState(emptyWorkspace)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [migrationWarning, setMigrationWarning] = useState('')

  const update = useCallback(async change => {
    try {
      await service.update(change)
      setError('')
      return true
    } catch (error) {
      setError(error.message)
      return false
    }
  }, [service])

  useEffect(() => {
    let active = true
    // Finish migration before observing reads so the live query stays read-only.
    let stop
    service.initialize().then(warning => {
      if (!active) return
      setMigrationWarning(warning)
      stop = service.subscribe(workspace => {
        setData(workspace)
        setLoading(false)
      }, error => {
        setError(error.message)
        setLoading(false)
      })
    }).catch(error => {
      if (active) {
        setError(error.message)
        setLoading(false)
      }
    })
    return () => {
      active = false
      stop?.()
    }
  }, [service])

  function clearMigrationWarning() {
    setMigrationWarning('')
  }

  return { data, loading, error, migrationWarning, update, service, clearMigrationWarning }
}
