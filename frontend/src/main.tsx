import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import AppProviders from './providers/AppProviders.tsx'
import { PREVIEW_FRAME_PATH } from './components/editor/preview/previewModel.ts'

const root = createRoot(document.getElementById('root')!)

if (window.location.pathname === PREVIEW_FRAME_PATH) {
  // Cửa sổ con của khung Điện thoại: không khởi động App để không đụng phiên đăng nhập của giáo viên.
  void import('./components/editor/preview/PreviewFrameRoot.tsx').then(({ default: PreviewFrameRoot }) => root.render(
    <StrictMode>
      <PreviewFrameRoot />
    </StrictMode>,
  ))
} else {
  root.render(
    <StrictMode>
      <AppProviders>
        <App />
      </AppProviders>
    </StrictMode>,
  )
}
