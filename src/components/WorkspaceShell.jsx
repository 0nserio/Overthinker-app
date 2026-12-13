import { useState } from 'react'
import {
  Asterisk, CalendarDays, ChevronRight, Menu, Moon, NotebookPen,
  PanelLeftClose, PanelLeftOpen, Settings2, Sun, Timer, BookOpen, CircleCheck,
} from 'lucide-react'
import Modal, { dismissModal } from './Modal.jsx'

export const WORKSPACES = [
  { key: 'today', title: 'Today', icon: CircleCheck },
  { key: 'calendar', title: 'Calendar', icon: CalendarDays },
  { key: 'focus', title: 'Focus', icon: Timer },
  { key: 'notes', title: 'Notes', icon: NotebookPen },
  { key: 'reflect', title: 'Reflect', icon: BookOpen },
  { key: 'settings', title: 'Settings', icon: Settings2 },
]

function Navigation({ page, onNavigate }) {
  return (
    <nav className="workspace-nav" aria-label="Workspaces">
      {WORKSPACES.map(({ key, title, icon: Icon }) => (
        <a className="nav-link" key={key} href={`#${key}`} aria-current={page === key ? 'page' : undefined} aria-label={title} title={title} onClick={onNavigate}>
          <Icon size={18} aria-hidden="true" />
          <span>{title}</span>
        </a>
      ))}
    </nav>
  )
}

export default function WorkspaceShell({ page, section, preferences, updatePreferences, dark, error, children }) {
  const [drawer, setDrawer] = useState(false)
  const collapsed = preferences.sidebarCollapsed
  const current = WORKSPACES.find(workspace => workspace.key === page)

  return (
    <div className={`shell ${collapsed ? 'sidebar-collapsed' : ''}`}>
      <a className="skip-link" href="#workspace-content" onClick={event => {
        event.preventDefault()
        document.getElementById('workspace-content').focus()
      }}>Skip to workspace</a>
      <aside className="sidebar">
        <a className="brand" href="#today" aria-label="Overthinker home">
          <span className="brand-mark"><Asterisk size={24} strokeWidth={2.1} /></span>
          <span className="brand-name">Overthinker<span>.</span></span>
        </a>
        <Navigation page={page} />
        <div className="sidebar-bottom">
          <button className="nav-link collapse-button" type="button" title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => updatePreferences({ sidebarCollapsed: !collapsed })}>
            {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}<span>Collapse</span>
          </button>
        </div>
      </aside>
      <div className="workspace-frame">
        <header className="topbar">
          <button className="icon-button mobile-menu" type="button" aria-label="Open navigation" aria-expanded={drawer} onClick={() => setDrawer(true)}><Menu size={21} /></button>
          <div className="breadcrumb"><span>Workspace</span><ChevronRight size={14} />{section ? <><span>{current.title}</span><ChevronRight size={14} /><strong>{section}</strong></> : <strong>{current.title}</strong>}</div>
          <button className="icon-button theme-button" type="button" aria-label={dark ? 'Use light mode' : 'Use dark mode'} onClick={() => updatePreferences({ theme: dark ? 'light' : 'dark' })}>
            {dark ? <Sun size={19} /> : <Moon size={18} />}
          </button>
        </header>
        <main id="workspace-content" tabIndex={-1} className="workspace-content">
          {error && <p className="storage-error" role="alert">{error}</p>}
          {children}
        </main>
      </div>
      {drawer && (
        <Modal title="Overthinker" onClose={() => setDrawer(false)} className="navigation-drawer">
          <Navigation page={page} onNavigate={dismissModal} />
        </Modal>
      )}
    </div>
  )
}
