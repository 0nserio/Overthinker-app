import { useCallback, useEffect, useState } from 'react'
import { emptyWorkspace } from '../data/workspaceModel.js'
import { localWorkspace } from '../services/workspace.js'

export function useWorkspace(service = localWorkspace) {
  const [data, setData] = useState(emptyWorkspace)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [migrationWarning, setMigrationWarning] = useState('')

  const commit = useCallback(async change => {
    try {
      const result = await service.update(change)
      if (result.status === 'applied') setError('')
      return result
    } catch (error) {
      setError(error.message)
      return { status: 'error' }
    }
  }, [service])

  const update = useCallback(async change => (await commit(change)).status === 'applied', [commit])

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

  return { data, loading, error, migrationWarning, update, commit, service, clearMigrationWarning }
}
