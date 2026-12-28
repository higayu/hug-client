import { useEffect, useState } from 'react'

const eventName = 'shared-settings-changed'
const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel(eventName) : null
channel?.addEventListener('message', ({ data }) => {
  window.dispatchEvent(new CustomEvent(eventName, { detail: data }))
})

// Notify mounted consumers in this window and other renderer windows.
export function notifySettingsChanged(topic) {
  window.dispatchEvent(new CustomEvent(eventName, { detail: topic }))
  channel?.postMessage(topic)
}

export function useSettingsRevision(topic) {
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    const changed = ({ detail }) => {
      if (detail === topic || detail === 'server') setRevision(value => value + 1)
    }
    window.addEventListener(eventName, changed)
    return () => window.removeEventListener(eventName, changed)
  }, [topic])
  return revision
}
