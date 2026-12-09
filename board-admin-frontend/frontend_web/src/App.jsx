import { Navigate, Route, Routes } from 'react-router-dom'
import { CheckCircle2, KeyRound, LockKeyhole, Power, UnlockKeyhole } from 'lucide-react'
import { api } from './api/client'
import AppShell from './components/AppShell'
import Dashboard from './pages/Dashboard'
import DevicesPage from './pages/DevicesPage'
import ResourcePage from './pages/ResourcePage'
import { LoginPage, VerifyPage } from './pages/AuthPages'
import { MeetingWorkspace, PaperWorkspace } from './pages/Workspaces'
import { ForgotPasswordPage, LandingPage, ProfilePage, ReportsHome, ResetPasswordPage, SettingsHome } from './pages/MobileParity'
import { useAuth } from './state/AuthContext'
import { meetingListEndpoint, permissionsFor } from './auth/permissions'
import FavoritesPage from './features/favorites/FavoritesPage'
import GlobalSearchPage from './features/search/GlobalSearchPage'
import { prepareMeetingPayload } from './features/meetings/meetingPayloads'
import { preparePaperPayload } from './features/papers/paperPayloads'
import { prepareCategoryPayload } from './features/admin/adminPayloads'
import UsersPage from './features/admin/UsersPage'
import CategoriesPage from './features/admin/CategoriesPage'
import SubcategoriesPage from './features/admin/SubcategoriesPage'
import PrivilegesPage from './features/admin/PrivilegesPage'
import { IssueReportPage, SettingGroupPage } from './features/admin/SettingsAndIssues'
import { MeetingHistoryPage, PagedReportPage, PersonalActivityPage, SnapshotReportPage } from './features/reports/ReportPages'
import CalendarPage from './features/meetings/CalendarPage'
import AccessValidationPage from './features/admin/AccessValidationPage'
import ContentVisibilityPage from './features/admin/ContentVisibilityPage'
import LegacyArchivePage from './pages/LegacyArchivePage'
import LegacyAuditPage from './pages/LegacyAuditPage'
import LegacyDevicePage from './pages/LegacyDevicePage'

const configs = {
  meetings:{title:'Meetings',description:'Plan, organize and monitor board meetings and circulars.',endpoint:'/meetings',createEndpoint:'/meetings',managerRole:'SECRETARY',preparePayload:prepareMeetingPayload,endpointFilter:{optionsEndpoint:'/subcategories',endpoint:id=>`/meetings/subcategory/${id}`,label:'Subcategory',allLabel:'All subcategories',optionLabel:'displayName'},actions:[{label:'Open',method:'put',path:r=>`/meetings/${r.id}/open`,when:r=>String(r.status).toUpperCase()==='DRAFT'},{label:'Close',method:'put',path:r=>`/meetings/${r.id}/close`,when:r=>String(r.status).toUpperCase()==='OPEN'},{label:'Delete',method:'delete',path:r=>`/meetings/${r.id}`,confirm:'Delete this meeting and its associated schedule?'}],fields:[{name:'title',label:'Meeting title',required:true,full:true},{name:'type',label:'Type',type:'select',options:['MEETING','CIRCULAR'],required:true},{name:'meetingDateTime',label:'Meeting date',type:'datetime-local',required:true},{name:'targetDateTime',label:'Target date',type:'datetime-local'},{name:'categoryId',label:'Category',optionsEndpoint:'/categories',optionLabel:'displayName',clears:['subcategoryId'],required:true},{name:'subcategoryId',label:'Subcategory',optionsEndpoint:'/subcategories',optionLabel:'displayName',dependsOn:'categoryId',filter:(item,form)=>Number(item.categoryId)===Number(form.categoryId),required:true},{name:'imageFile',label:'Meeting image',type:'file',accept:'image/png,image/jpeg,image/webp',full:true},{name:'location',label:'Location'},{name:'description',label:'Description',type:'textarea',full:true}]},
  papers:{title:'Board Papers',description:'A secure library of papers, attachments and supporting documents.',endpoint:'/papers',createEndpoint:'/papers',managerRole:'SECRETARY',preparePayload:preparePaperPayload,fields:[{name:'meetingId',label:'Meeting',optionsEndpoint:'/meetings',optionLabel:'title',clears:['agendaItemId'],required:true},{name:'agendaItemId',label:'Agenda item',optionsEndpoint:form=>`/agendas/items/${form.meetingId}`,optionLabel:'title',dependsOn:'meetingId'},{name:'title',label:'Paper title',required:true,full:true},{name:'paperType',label:'Paper type',type:'select',options:['APPROVAL','INFORMATION','DISCUSSION_ITEM','DISCUSSION_PAPER','SUPPORTING_DOCUMENT'],required:true},{name:'sourceFile',label:'Primary paper file',type:'file',accept:'application/pdf',required:true,full:true},{name:'referenceNumber',label:'Reference number'},{name:'versionNumber',label:'Version',type:'number'},{name:'requiresApproval',label:'Requires approval',type:'checkbox'},{name:'isMainPaper',label:'Main paper',type:'checkbox'},{name:'disclaimerMessage',label:'Disclaimer',type:'textarea',full:true}]},
  approvals:{title:'Approvals',description:'Monitor board paper decisions and approval progress.',endpoint:'/admin-reports/pending-approvals'},
  users:{title:'Users',description:'Manage accounts, roles and access to the board workspace.',endpoint:'/users',createEndpoint:'/users',managerRole:'ADMIN',editable:true,columns:['username','displayName','boardEmail','role','accessProfile','status'],actions:[{label:'Activate',icon:<CheckCircle2/>,method:'put',path:r=>`/users/${r.id}/activate`},{label:'Deactivate',icon:<Power/>,method:'put',path:r=>`/users/${r.id}/deactivate`},{label:'Lock',icon:<LockKeyhole/>,method:'put',path:r=>`/users/${r.id}/lock`},{label:'Unlock',icon:<UnlockKeyhole/>,method:'put',path:r=>`/users/${r.id}/unlock`},{label:'Reset password',icon:<KeyRound/>,method:'put',path:r=>`/users/${r.id}/reset-password`,confirm:'Email this user a password reset link?'}],fields:[{name:'username',label:'Username',required:true,createOnly:true},{name:'password',label:'Temporary password',type:'password',required:true,createOnly:true},{name:'firstName',label:'First name',required:true},{name:'lastName',label:'Last name',required:true},{name:'displayName',label:'Display name'},{name:'boardEmail',label:'Board email',type:'email',required:true},{name:'officeEmail',label:'Office email',type:'email'},{name:'officeNumber',label:'Office number'},{name:'mobileNumber',label:'Mobile number'},{name:'jobTitle',label:'Job title'},{name:'role',label:'Role',type:'select',options:['ADMIN','SECRETARY','MEMBER'],required:true},{name:'boardType',label:'Board type',type:'select',options:['MEMBER','ORGANIZER','SUPPORT_TEAM'],required:true},{name:'accessProfile',label:'Access profile',type:'select',options:['BOARD_ADMINISTRATOR','SYSTEM_ADMINISTRATOR','BOARD_SECRETARY','SECRETARY_ASSISTANT','SECRETARY_UPLOAD_ONLY','MEMBER','MEMBER_VIEW_ONLY','MEMBER_VIEW_COMMENTS'],required:true},{name:'twoStepEnabled',label:'Two-step authentication',type:'checkbox'}]},
  categories:{title:'Categories',description:'Organize board content into clear business categories.',endpoint:'/categories',createEndpoint:'/categories',managerRole:'SECRETARY',editable:true,deletable:true,preparePayload:prepareCategoryPayload,fields:[{name:'name',label:'Name',required:true},{name:'displayName',label:'Display name',required:true},{name:'displayOrder',label:'Display order',type:'number'},{name:'imageUrl',type:'hidden'},{name:'imageFile',label:'Category image',type:'file',accept:'image/png,image/jpeg,image/webp',full:true}]},
  subcategories:{title:'Subcategories',description:'Manage detailed content classifications within categories.',endpoint:'/subcategories',createEndpoint:'/subcategories',managerRole:'SECRETARY',editable:true,deletable:true,fields:[{name:'categoryId',label:'Category',optionsEndpoint:'/categories',optionLabel:'displayName',required:true},{name:'name',label:'Name',required:true},{name:'displayName',label:'Display name',required:true},{name:'displayOrder',label:'Display order',type:'number'}]},
  privileges:{title:'Privileges',description:'Assign category and subcategory responsibilities to members.',endpoint:'/privileges',createEndpoint:'/privileges',managerRole:'ADMIN',endpointFilter:{optionsEndpoint:'/users',endpoint:id=>`/privileges/user/${id}`,label:'User',allLabel:'All users',optionLabel:'username'},actions:[{label:'Remove',run:row=>api.delete('/privileges',{params:{userId:row.userId,subcategoryId:row.subcategoryId}}),confirm:'Remove this privilege?'}],fields:[{name:'userId',label:'User',optionsEndpoint:'/users',optionLabel:'username',required:true},{name:'subcategoryId',label:'Subcategory',optionsEndpoint:'/subcategories',optionLabel:'displayName',required:true},{name:'assignedRole',label:'Assigned role',type:'select',options:['MEMBER','SECRETARY','VIEW_ONLY','COMMENT_ONLY'],required:true},{name:'displaySequence',label:'Display sequence',type:'number'}]},
  devices:{title:'Devices',description:'Review pending requests and manage registered devices.',endpoint:'/devices',columns:['deviceId','username','deviceInfo','boardPacVersion','osVersion','status'],actions:[{label:'Approve',method:'put',path:r=>`/devices/${r.id}/approve`,when:r=>['PENDING','REQUESTED','AWAITING_APPROVAL'].includes(String(r.status).toUpperCase())},{label:'Deactivate',method:'put',path:r=>`/devices/${r.id}/deactivate`,when:r=>['APPROVED','ACTIVE'].includes(String(r.status).toUpperCase())},{label:'Wipe',method:'put',path:r=>`/devices/${r.id}/wipe`,confirm:'Request a remote wipe for this device?'}]},
  'pack-delivery':{title:'Pack Delivery',description:'Track delivery of board packs to participants.',endpoint:user=>`/pack-delivery/user/${user.id}`},
  settings:{title:'Settings',description:'Configure board, meeting, agenda and security preferences.',endpoint:'/settings',createEndpoint:'/settings',fields:[{name:'settingKey',label:'Setting key',required:true},{name:'settingValue',label:'Value',required:true},{name:'settingGroup',label:'Group',required:true}]},
}
function Protected(){const {user,initializing}=useAuth();if(initializing)return <div className="center-page"><span className="spinner"/><h2>Restoring your session</h2></div>;return user?<AppShell/>:<Navigate to="/login" replace/>}
function RequirePermission({name,children}){const {user}=useAuth();return permissionsFor(user)[name]?children:<Navigate to="/dashboard" replace/>}
function Module({name}){const {user,role}=useAuth();const access=permissionsFor(user);const config=configs[name];const viewPermission={meetings:'canViewMeetings',papers:'canViewPapers',approvals:'canViewPendingApprovals',users:'canViewUsers',categories:'canViewCategories',subcategories:'canViewSubcategories',privileges:'canManagePrivileges',devices:'canManageDevices','pack-delivery':'canViewPackDelivery'}[name];if(viewPermission&&!access[viewPermission])return <Navigate to="/dashboard" replace/>;if(name==='devices')return <DevicesPage/>;if(name==='users')return <UsersPage/>;if(name==='categories')return <CategoriesPage canManage={access.canManageCategories}/>;if(name==='subcategories')return <SubcategoriesPage canManage={access.canManageSubcategories}/>;if(name==='privileges')return <PrivilegesPage/>;const permission={meetings:'canManageMeetings',papers:'canUploadPapers',categories:'canManageCategories',subcategories:'canManageSubcategories',privileges:'canManagePrivileges',users:'canManageUsers'}[name];const canManage=permission?access[permission]:!config.managerRole||role===config.managerRole;const viewAction=name==='meetings'?{label:'View',link:r=>`/meetings/${r.id}`}:name==='papers'?{label:'View',link:r=>`/papers/${r.id}`}:null;const endpoint=name==='meetings'?meetingListEndpoint(user):typeof config.endpoint==='function'?config.endpoint(user):config.endpoint;return <ResourcePage {...config} rowLink={name==='meetings'?(row=>`/meetings/${row.id}`):undefined} createEndpoint={canManage?config.createEndpoint:undefined} editable={canManage&&config.editable} deletable={canManage&&config.deletable} actions={[...(viewAction?[viewAction]:[]),...(canManage?(config.actions||[]):[])]} endpoint={endpoint}/>}
function AdminArchive(){const {role}=useAuth();return role==='ADMIN'?<LegacyArchivePage/>:<Navigate to="/dashboard" replace/>}
function AdminLegacyAudit(){const {role}=useAuth();return role==='ADMIN'?<LegacyAuditPage/>:<Navigate to="/dashboard" replace/>}
function AdminLegacyDevices(){const {role}=useAuth();return role==='ADMIN'?<LegacyDevicePage/>:<Navigate to="/dashboard" replace/>}
function NotFound(){return <div className="center-page"><b>404</b><h2>Page not found</h2><p>The page you requested does not exist.</p><a href="/dashboard" className="primary">Return to dashboard</a></div>}
export default function App(){return <Routes>
  <Route path="/" element={<LandingPage/>}/>
  <Route path="/login" element={<LoginPage/>}/>
  <Route path="/verify-2fa" element={<VerifyPage/>}/>
  <Route path="/forgot-password" element={<ForgotPasswordPage/>}/>
  <Route path="/reset-password" element={<ResetPasswordPage/>}/>
  <Route element={<Protected/>}>
    <Route path="/dashboard" element={<Dashboard/>}/>
    {Object.keys(configs).filter(name=>name!=='settings').map(name=><Route key={name} path={`/${name}`} element={<Module name={name}/>}/>)}
    <Route path="/legacy-archive" element={<AdminArchive/>}/>
    <Route path="/legacy-audit" element={<AdminLegacyAudit/>}/>
    <Route path="/legacy-devices" element={<AdminLegacyDevices/>}/>
    <Route path="/meetings/:id" element={<RequirePermission name="canViewMeetings"><MeetingWorkspace/></RequirePermission>}/>
    <Route path="/papers/:id" element={<RequirePermission name="canViewPapers"><PaperWorkspace/></RequirePermission>}/>
    <Route path="/favorites" element={<RequirePermission name="canViewFavorites"><FavoritesPage/></RequirePermission>}/>
    <Route path="/search" element={<GlobalSearchPage/>}/>
    <Route path="/calendar" element={<RequirePermission name="canViewMeetings"><CalendarPage/></RequirePermission>}/>
    <Route path="/reports" element={<RequirePermission name="canViewReports"><ReportsHome/></RequirePermission>}/>
    <Route path="/reports/login-history" element={<RequirePermission name="canViewAdminReports"><PagedReportPage kind="login"/></RequirePermission>}/>
    <Route path="/reports/audit-logs" element={<RequirePermission name="canViewAdminReports"><PagedReportPage kind="audit"/></RequirePermission>}/>
    <Route path="/reports/activity" element={<RequirePermission name="canViewPersonalActivity"><PersonalActivityPage/></RequirePermission>}/>
    <Route path="/reports/meeting-history" element={<RequirePermission name="canViewMeetingHistory"><MeetingHistoryPage/></RequirePermission>}/>
    <Route path="/reports/user-category" element={<RequirePermission name="canViewAdminReports"><SnapshotReportPage type="category"/></RequirePermission>}/>
    <Route path="/reports/license-utilization" element={<RequirePermission name="canViewAdminReports"><SnapshotReportPage type="license"/></RequirePermission>}/>
    <Route path="/reports/pending-approvals" element={<RequirePermission name="canViewPendingApprovals"><SnapshotReportPage type="approvals"/></RequirePermission>}/>
    <Route path="/settings" element={<RequirePermission name="canManageSettings"><SettingsHome/></RequirePermission>}/>
    <Route path="/settings/content-visibility" element={<RequirePermission name="canManageSettings"><ContentVisibilityPage/></RequirePermission>}/>
    <Route path="/settings/:group" element={<RequirePermission name="canManageSettings"><SettingGroupPage/></RequirePermission>}/>
    <Route path="/issues" element={<RequirePermission name="canReportIssues"><IssueReportPage/></RequirePermission>}/>
    <Route path="/profile" element={<ProfilePage/>}/>
    <Route path="/access-control" element={<RequirePermission name="canManageAccessControl"><AccessValidationPage/></RequirePermission>}/>
    <Route path="/access-validation" element={<Navigate to="/access-control" replace/>}/>
  </Route>
  <Route path="*" element={<NotFound/>}/>
</Routes>}
