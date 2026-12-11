import { useCallback, useEffect, useState } from 'react'
import { emptyWorkspace, localWorkspace } from '../services/workspace.js'

function initialState(service) {
  try {
    return { data: service.load(), error: '' }
  } catch (error) {
    return { data: emptyWorkspace(), error: error.message }
  }
}

export function useWorkspace(service = localWorkspace) {
  const [state, setState] = useState(() => initialState(service))

  const update = useCallback(change => {
    try {
      const data = service.update(change)
      setState({ data, error: '' })
      return true
    } catch (error) {
      setState(previous => ({ ...previous, error: error.message }))
      return false
    }
  }, [service])

  useEffect(() => service.subscribe(() => {
    try {
      setState({ data: service.load(), error: '' })
    } catch (error) {
      setState(previous => ({ ...previous, error: error.message }))
    }
  }), [service])

  return { ...state, update }
}
