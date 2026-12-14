import { Suspense, lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './components/ProtectedRoute'
import LoadingSpinner from './components/LoadingSpinner'
import AuthLayout from './layouts/AuthLayout'
import AppLayout from './layouts/AppLayout'
import OnboardingProvider from './components/onboarding/OnboardingProvider'
import { ROUTES } from './routes/paths'

// Mỗi trang tải riêng khi cần: giáo viên mở trang đăng nhập không phải tải cả trình soạn thảo và Canvas (konva nặng).
const Dashboard = lazy(() => import('./pages/Dashboard'))
const CreateGamePage = lazy(() => import('./pages/CreateGamePage'))
const MyGamesPage = lazy(() => import('./pages/MyGamesPage'))
const ResultsPage = lazy(() => import('./pages/ResultsPage'))
const ClassroomsPage = lazy(() => import('./pages/ClassroomsPage'))
const TeacherProfilePage = lazy(() => import('./pages/TeacherProfilePage'))
const SendFeedbackPage = lazy(() => import('./pages/SendFeedbackPage'))
const AdminFeedbackPage = lazy(() => import('./pages/admin/AdminFeedbackPage'))
const WorkspaceEditor = lazy(() => import('./pages/WorkspaceEditor'))
const LoginPage = lazy(() => import('./pages/LoginPage'))
const RegisterPage = lazy(() => import('./pages/RegisterPage'))
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage'))
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'))
const PlayPage = lazy(() => import('./player/pages/PlayPage'))
const JoinPage = lazy(() => import('./player/pages/JoinPage'))
const PresentPage = lazy(() => import('./player/pages/PresentPage'))
const RoomHostPage = lazy(() => import('./player/pages/RoomHostPage'))
const RoomJoinPage = lazy(() => import('./player/pages/RoomJoinPage'))
const PresentationScreen = lazy(() => import('./player/presentation/PresentationScreen'))
const TeacherControlPanel = lazy(() =>
  import('./teacher/TeacherControlPanel').then((m) => ({ default: m.TeacherControlPanel })),
)
const AdminLayout = lazy(() => import('./layouts/AdminLayout'))
const AdminProtectedRoute = lazy(() => import('./components/AdminProtectedRoute'))
const TeacherManagementPage = lazy(() => import('./pages/admin/TeacherManagementPage'))
const AuditLogPage = lazy(() => import('./pages/admin/AuditLogPage'))
const AdminDashboardPage = lazy(() => import('./pages/admin/AdminDashboardPage'))
const AIConfigPage = lazy(() => import('./pages/admin/AIConfigPage'))
const NotFound = lazy(() => import('./pages/NotFound'))
const CanvasSandbox = lazy(() => import('./pages/dev/CanvasSandbox'))
const UiKit = lazy(() => import('./pages/dev/UiKit'))

function PageFallback() {
  return (
    <div className="grid min-h-[50vh] place-items-center" role="status">
      <LoadingSpinner />
    </div>
  )
}

function App() {
  return (
    <Suspense fallback={<PageFallback />}>
      <Routes>
        <Route path="/" element={<Navigate to={ROUTES.login} replace />} />
        {/* Chỉ tồn tại ở bản dev (import.meta.env.DEV=false khi `npm run build`) — route tạm để
          test Canvas Engine bằng fixture, xoá khi nối renderer vào WorkspaceEditor/GamePlayer thật. */}
        {import.meta.env.DEV && (
          <Route path="/dev/canvas-sandbox" element={<CanvasSandbox />} />
        )}
        {import.meta.env.DEV && <Route path="/dev/ui-kit" element={<UiKit />} />}
        {import.meta.env.DEV && (
          <Route path="/dev/type-specimen" element={<Navigate to="/dev/ui-kit" replace />} />
        )}

        <Route element={<AuthLayout />}>
          <Route path={ROUTES.login} element={<LoginPage />} />
          <Route path={ROUTES.register} element={<RegisterPage />} />
          <Route path={ROUTES.forgotPassword} element={<ForgotPasswordPage />} />
          <Route path={ROUTES.resetPassword} element={<ResetPasswordPage />} />
        </Route>

        {/* Học sinh vào bằng mã, không cần tài khoản: nằm ngoài ProtectedRoute. */}
        <Route path={ROUTES.play} element={<PlayPage />} />
        <Route path={ROUTES.join} element={<JoinPage />} />
        <Route path={ROUTES.roomJoin} element={<RoomJoinPage />} />

        {/* Trình chiếu: cần đăng nhập giáo viên nhưng chiếm cả màn hình, không nằm trong AppLayout. */}
        <Route
          path={ROUTES.present}
          element={
            <ProtectedRoute>
              <PresentPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.roomHost}
          element={
            <ProtectedRoute>
              <RoomHostPage />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.liveArenaPresentation}
          element={
            <ProtectedRoute>
              <PresentationScreen />
            </ProtectedRoute>
          }
        />
        <Route
          path={ROUTES.liveArenaTeacherControl}
          element={
            <ProtectedRoute>
              <TeacherControlPanel />
            </ProtectedRoute>
          }
        />

        <Route
          element={
            <ProtectedRoute>
              <OnboardingProvider><AppLayout /></OnboardingProvider>
            </ProtectedRoute>
          }
        >
          <Route path={ROUTES.dashboard} element={<Dashboard />} />
          <Route path={ROUTES.createGame} element={<CreateGamePage />} />
          <Route path={ROUTES.workspace} element={<MyGamesPage />} />
          <Route path={ROUTES.workspaceEditor} element={<WorkspaceEditor />} />
          <Route path={ROUTES.results} element={<ResultsPage />} />
          <Route path={ROUTES.classrooms} element={<ClassroomsPage />} />
          <Route path={ROUTES.teacherProfile} element={<TeacherProfilePage />} />
          <Route path={ROUTES.feedback} element={<SendFeedbackPage />} />
        </Route>

        {/* Phân hệ Quản trị viên (Admin Portal - FR-12, FR-13, FR-14) */}
        <Route
          path="/admin"
          element={
            <AdminProtectedRoute>
              <AdminLayout />
            </AdminProtectedRoute>
          }
        >
          <Route index element={<Navigate to={ROUTES.adminTeachers} replace />} />
          <Route path={ROUTES.adminTeachers} element={<TeacherManagementPage />} />
          <Route path={ROUTES.adminAuditLogs} element={<AuditLogPage />} />
          <Route path={ROUTES.adminFeedback} element={<AdminFeedbackPage />} />
          <Route path={ROUTES.adminDashboard} element={<AdminDashboardPage />} />
          <Route path={ROUTES.adminAiConfig} element={<AIConfigPage />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  )
}

export default App
