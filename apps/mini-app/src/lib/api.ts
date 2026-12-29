import WebApp from '@twa-dev/sdk';const API=import.meta.env.VITE_API_BASE_URL??'';const ADMIN_REFRESH_KEY='paxtaobod_admin_refresh_v2';
const ADMIN_USER_KEY='paxtaobod_admin_user_v2';
let adminSessionToken='';
let adminRefreshToken='';
let adminRefreshUserId='';
try{adminRefreshToken=localStorage.getItem(ADMIN_REFRESH_KEY)??'';adminRefreshUserId=localStorage.getItem(ADMIN_USER_KEY)??'';}catch{}
let adminRefreshPromise:Promise<boolean>|null=null;
export function hasAdminSession(){return Boolean(adminSessionToken);}
class ApiRequestError extends Error{constructor(message:string,readonly status:number){super(message);}}
async function requestPost<T>(path:string,body:Record<string,unknown>={}):Promise<T>{
 const r=await fetch(API+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const contentType=r.headers.get('content-type')??'';
 const raw=await r.text();let data:any={};
 if(raw){try{data=JSON.parse(raw);}catch{console.error('API returned a non-JSON response:',{path,status:r.status,contentType});throw new Error('Server JSON formatida javob bermadi (HTTP '+r.status+').');}}
 if(!r.ok){const message=typeof data?.message==='string'?data.message:Array.isArray(data?.message)?data.message.filter((x:unknown)=>typeof x==='string').join(' '):'';throw new ApiRequestError(message||('Server so‘rovni rad etdi (HTTP '+r.status+').'),r.status);}
 return data as T;
}
function saveAdminTokens(result:{token:string;refreshToken:string;userId:string}){
 adminSessionToken=result.token;adminRefreshToken=result.refreshToken;adminRefreshUserId=result.userId;
 try{localStorage.setItem(ADMIN_REFRESH_KEY,result.refreshToken);localStorage.setItem(ADMIN_USER_KEY,result.userId);}catch{}
}
export async function restoreAdminSession(expectedUserId:string=adminRefreshUserId):Promise<boolean>{
 if(!adminRefreshToken||!expectedUserId)return false;
 if(adminRefreshUserId!==expectedUserId){adminSessionToken='';adminRefreshToken='';adminRefreshUserId='';try{localStorage.removeItem(ADMIN_REFRESH_KEY);localStorage.removeItem(ADMIN_USER_KEY);}catch{}return false;}
 if(adminRefreshPromise)return adminRefreshPromise;
 adminRefreshPromise=(async()=>{try{
  const result=await requestPost<{token:string;refreshToken:string;userId:string}>('/api/auth/admin-session/refresh',{refreshToken:adminRefreshToken});
  if(result.userId!==expectedUserId)throw new Error('Administrator sessiyasi boshqa Telegram hisobiga tegishli.');
  saveAdminTokens(result);return true;
 }catch{adminSessionToken='';adminRefreshToken='';adminRefreshUserId='';try{localStorage.removeItem(ADMIN_REFRESH_KEY);localStorage.removeItem(ADMIN_USER_KEY);}catch{}return false;}
 })().finally(()=>{adminRefreshPromise=null;});
 return adminRefreshPromise;
}
export function clearAdminSession(){
 const refreshToken=adminRefreshToken;adminSessionToken='';adminRefreshToken='';adminRefreshUserId='';
 try{localStorage.removeItem(ADMIN_REFRESH_KEY);localStorage.removeItem(ADMIN_USER_KEY);}catch{}
 if(refreshToken)void requestPost('/api/auth/admin-session/logout',{refreshToken}).catch(()=>{});
}
async function post<T>(path:string,body:Record<string,unknown>={}):Promise<T>{
 const isAdminRequest=path.startsWith('/api/admin/');
 const send=()=>requestPost<T>(path,isAdminRequest&&adminSessionToken?{...body,initData:adminSessionToken}:body);
 try{return await send();}catch(error){
  if(!isAdminRequest||!adminRefreshToken||!(error instanceof ApiRequestError)||error.status!==401)throw error;
  if(!await restoreAdminSession())throw error;
  return send();
 }
}

type ResponseCacheEntry={expiresAt:number;value:unknown};
const responseCache=new Map<string,ResponseCacheEntry>();
const pendingReadRequests=new Map<string,Promise<unknown>>();
function invalidateCached(path:string){
 for(const key of responseCache.keys())if(key.startsWith(path+'|'))responseCache.delete(key);
}
function cachedPost<T>(path:string,body:Record<string,unknown>,ttlMs=20000):Promise<T>{
 const key=path+'|'+JSON.stringify(body);
 const cached=responseCache.get(key);
 if(cached&&cached.expiresAt>Date.now())return Promise.resolve(cached.value as T);
 if(cached)responseCache.delete(key);
 const pending=pendingReadRequests.get(key);
 if(pending)return pending as Promise<T>;
 const request=post<T>(path,body).then(value=>{
  responseCache.set(key,{value,expiresAt:Date.now()+ttlMs});
  while(responseCache.size>80)responseCache.delete(responseCache.keys().next().value as string);
  return value;
 }).finally(()=>pendingReadRequests.delete(key));
 pendingReadRequests.set(key,request);
 return request;
}
export async function loginAdmin(login:string){const result=await requestPost<{success:true;token:string;refreshToken:string;userId:string;expiresIn:number;role:string;permissions:string[]}>('/api/auth/admin-login',{initData:WebApp.initData,login});saveAdminTokens(result);return result;}
export async function authenticateTelegram(){if(!WebApp.initData)return{authenticated:false as const};return post<{authenticated:true;user:AppUser}>('/api/auth/telegram',{initData:WebApp.initData});}export interface AppUser{id:string;firstName:string|null;lastName:string|null;nickname:string|null;classId:string|null;registrationStatus:string;registrationRejectionReason?:string|null;profileComplete:boolean;role:string;permissions?:string[];}export interface SchoolClass{id:string;name:string;grade:number;section:string;}export async function getClasses(){const r=await fetch(API+'/api/auth/classes');const data=await r.json().catch(()=>null) as unknown;if(!r.ok){const message=data&&typeof data==='object'&&'message' in data?(data as {message?:unknown}).message:undefined;const detail=typeof message==='string'?message:Array.isArray(message)?message.filter((x):x is string=>typeof x==='string').join(' '):'';throw new Error(detail||`Sinflarni yuklash amalga oshmadi (HTTP ${r.status}).`);}if(!Array.isArray(data))throw new Error('Server sinflar ro‘yxatini noto‘g‘ri formatda yubordi.');return data as SchoolClass[];}export async function completeProfile(input:{firstName:string;lastName:string;nickname:string;classId:string}){return post<{success:true;user:AppUser}>('/api/auth/profile',{...input,initData:WebApp.initData});}
export interface AdminStudent{id:string;first_name:string|null;last_name:string|null;nickname:string|null;class_id:string|null;class_name:string|null;registration_status:string;telegram_username:string|null;created_at:string;stars:number;level:string;rank:number;completed_tests:number;completed_games:number;}
export interface AdminClass{id:string;name:string;grade:number;section:string;is_active:boolean;sort_order:number;}
export interface AdminPresenceStudent{id:string;firstName:string|null;lastName:string|null;nickname:string|null;className:string|null;lastSeenAt:string;}
export interface AdminStarMilestone{userId:string;firstName:string|null;lastName:string|null;nickname:string|null;className:string|null;starsAtMilestone:number;achievedAt:string;}
export type AdminOverview=Record<'app_users'|'telegram_bot_users'|'classes'|'books'|'tests'|'assignments'|'zakovat_teams'|'news_posts',number>&{totalStudents:number;onlineNow:number;todayActive:number;onlineStudents:AdminPresenceStudent[];first500Achievers:AdminStarMilestone[];weeklyActivity:{date:string;label:string;count:number}[];topClasses:{name:string;stars:number;events:number}[];recentActivities:{id:string;studentName:string;className:string;action:string;detail:string;status:string;at:string}[]};
export interface AdminAccount{id:string;user_id:string;status:string;approved_at:string|null;created_at:string;first_name:string|null;last_name:string|null;nickname:string|null;telegram_username:string|null;role_code:string;role_title:string;permissions:string[];}
export async function getAdminAccounts(){return post<AdminAccount[]>('/api/admin/admins',{initData:WebApp.initData});}
export async function revokeAdminAccount(accountId:string){return post<{success:true;account:{id:string;status:string}}>('/api/admin/admins/revoke',{initData:WebApp.initData,accountId});}
export async function updateAdminPermissions(accountId:string,permissions:string[]){return post<{success:true;account:{id:string;permissions:string[]}}>('/api/admin/admins/permissions',{initData:WebApp.initData,accountId,permissions});}
export interface AdminSettings{registrationEnabled:boolean;zakovatEnabled:boolean;newsDefaultVisibilityDelayHours:number;}
export async function getAdminSettings(){return post<AdminSettings>('/api/admin/settings',{initData:WebApp.initData});}
export async function updateAdminSettings(settings:AdminSettings){return post<AdminSettings>('/api/admin/settings/update',{initData:WebApp.initData,...settings});}
export interface AdminMediaFile{bucket:string;name:string;created_at:string|null;updated_at:string|null;size:number;mime_type:string;}
export async function getAdminMedia(){return post<AdminMediaFile[]>('/api/admin/media',{initData:WebApp.initData});}
export async function getAdminOverview(){return post<AdminOverview>('/api/admin/overview',{initData:WebApp.initData});}
export async function getAdminNotifications(){return post<StudentNotification[]>('/api/admin/notifications',{initData:WebApp.initData});}
export async function markAdminNotificationsRead(){return post<{success:true;markedCount:number}>('/api/admin/notifications/read-all',{initData:WebApp.initData});}
export async function dismissAdminNotification(notificationId:string){return post<{success:true;id:string}>('/api/admin/notifications/dismiss',{initData:WebApp.initData,notificationId});}
export interface AdminColleague{id:string;firstName:string|null;lastName:string|null;nickname:string|null;telegramUsername:string|null;lastSeenAt:string|null;roleTitle:string;}
export interface AdminColleagueMessage{id:string;sender_id:string;message_type:string;body:string|null;created_at:string;edited_at:string|null;deleted_at:string|null;}
export async function getAdminColleagues(){return post<AdminColleague[]>('/api/admin/colleagues',{initData:WebApp.initData});}
export async function openAdminColleagueChat(otherUserId:string){return post<{roomId:string}>('/api/admin/colleagues/chat/open',{initData:WebApp.initData,otherUserId});}
export async function getAdminColleagueMessages(roomId:string){return post<AdminColleagueMessage[]>('/api/admin/colleagues/chat/messages',{initData:WebApp.initData,roomId});}
export async function sendAdminColleagueMessage(roomId:string,body:string){return post<AdminColleagueMessage>('/api/admin/colleagues/chat/send',{initData:WebApp.initData,roomId,body});}

export interface AdminStudentsPage{items:AdminStudent[];total:number;offset:number;limit:number;}
export async function getAdminStudents(search='',classId='',offset=0){return post<AdminStudentsPage>('/api/admin/students',{initData:WebApp.initData,search,classId:classId||undefined,offset});}
export interface AdminOwnProfile{id:string;firstName:string|null;lastName:string|null;nickname:string|null;telegramUsername:string|null;subject:string;role:string;}
export async function getAdminOwnProfile(){return post<AdminOwnProfile>('/api/admin/profile',{initData:WebApp.initData});}
export async function updateAdminOwnProfile(input:{firstName:string;lastName:string;subject:string}){return post<{success:true;profile:AdminOwnProfile}>('/api/admin/profile/update',{initData:WebApp.initData,...input});}
export interface AdminStudentPost{id:string;author_id:string;caption:string;imageUrl:string|null;created_at:string;likesCount:number;commentsCount:number;author:{id:string;firstName:string|null;lastName:string|null;nickname:string|null;className:string|null}|null;}
export async function getAdminStudentPosts(){return post<AdminStudentPost[]>('/api/admin/student-posts',{initData:WebApp.initData});}
export interface AdminStudentProfileInsights{profile:{id:string;firstName:string|null;lastName:string|null;nickname:string|null;telegramUsername:string|null;className:string|null;status:string;createdAt:string;lastSeenAt:string|null;bio:string|null};stats:{stars:number;rank:number;level:string;completedTests:number;averageTestScore:number;correctAnswers:number;completedGames:number;posts:number;comments:number;friends:number;booksStarted:number;booksCompleted:number;achievements:number;certificates:number};recentTests:{score:number;correctCount:number;totalQuestions:number;finishedAt:string}[];recentGames:{score:number;status:string;finishedAt:string}[];}
export async function getAdminStudentProfileInsights(studentId:string){return post<AdminStudentProfileInsights>('/api/admin/students/profile-insights',{initData:WebApp.initData,studentId});}

export async function setAdminStudentAccess(userId:string,status:'blocked'|'profile_completed'){return post<{success:true;user:{id:string;registration_status:string}}>('/api/admin/students/access',{initData:WebApp.initData,userId,status});}export async function forceLogoutAdminStudent(userId:string){return post<{success:true;userId:string}>('/api/admin/students/force-logout',{initData:WebApp.initData,userId});}
export interface ManagedSubject{id:string;name:string;description:string|null;is_active:boolean;}
export async function getAdminSubjects(){return post<ManagedSubject[]>('/api/admin/subjects',{initData:WebApp.initData});}
export async function createAdminSubject(name:string,description=''){return post<ManagedSubject>('/api/admin/subjects/create',{initData:WebApp.initData,name,description});}
export async function toggleAdminSubject(subjectId:string,isActive:boolean){return post<Pick<ManagedSubject,'id'|'name'|'is_active'>>('/api/admin/subjects/toggle',{initData:WebApp.initData,subjectId,isActive});}
export async function getAdminClasses(){return post<AdminClass[]>('/api/admin/classes',{initData:WebApp.initData});}
export interface AdminClassInsight{classId:string;students:number;subjects:number;tests:number;}
export interface AdminSubjectInsight{subjectId:string;classes:number;tests:number;}
export async function getAdminClassInsights(){return post<AdminClassInsight[]>('/api/admin/classes/insights',{initData:WebApp.initData});}
export async function getAdminSubjectInsights(){return post<AdminSubjectInsight[]>('/api/admin/subjects/insights',{initData:WebApp.initData});}

export async function createAdminClass(name:string){return post<AdminClass>('/api/admin/classes/create',{initData:WebApp.initData,name});}
export async function toggleAdminClass(classId:string,isActive:boolean){return post<Pick<AdminClass,'id'|'name'|'is_active'>>('/api/admin/classes/toggle',{initData:WebApp.initData,classId,isActive});}

export interface StudentNotification{id:string;type:string;title:string;body:string|null;payload:Record<string,unknown>;created_at:string;read_at?:string|null;}
export async function getStudentNotifications(){return cachedPost<StudentNotification[]>('/api/auth/notifications',{initData:WebApp.initData},15000);}
export async function markAllStudentNotificationsRead(){const result=await post<{success:true;markedCount:number}>('/api/auth/notifications/read-all',{initData:WebApp.initData});invalidateCached('/api/auth/notifications');return result;}
export async function markStudentNotificationRead(notificationId:string){const result=await post<{success:true;id:string}>('/api/auth/notifications/read',{initData:WebApp.initData,notificationId});invalidateCached('/api/auth/notifications');return result;}
export type RankingPeriod='weekly'|'overall'|'class';
export interface StudentRankEntry{userId:string;firstName:string|null;lastName:string|null;nickname:string|null;className:string|null;totalStars:number;weeklyStars:number;levelName:string;schoolRank:number;completedTests:number;completedGames:number;rank:number;}
export interface StudentRankingData{period:RankingPeriod;className:string|null;weekStartsAt:string;entries:StudentRankEntry[];me:StudentRankEntry|null;}
export async function getStudentRanking(period:RankingPeriod='weekly'){return cachedPost<StudentRankingData>('/api/auth/ranking',{initData:WebApp.initData,period},20000);}
export interface HomeSummary{stars:number;levelName:string;completedTests:number;weeklyRank:number|null;weeklyParticipants:number;}
export async function getHomeSummary(){return cachedPost<HomeSummary>('/api/auth/home-summary',{initData:WebApp.initData},15000);}
export interface NewsMediaItem{path:string;url:string;kind:'image'|'video'|'audio';mime_type:string;file_name:string;}export interface SchoolNews{id:string;title:string;body:string;image_paths?:string[];media_items?:NewsMediaItem[];published_at:string|null;visible_at?:string|null;visibility_delay_hours?:number;status?:'draft'|'published'|'archived';created_at?:string;likesCount?:number;likedByMe?:boolean;}
export async function getPublishedNews(){return cachedPost<SchoolNews[]>('/api/auth/news/feed',{initData:WebApp.initData},30000);}export async function toggleStudentNewsLike(newsId:string){const result=await post<{newsId:string;liked:boolean;likesCount:number}>('/api/auth/news/like',{initData:WebApp.initData,newsId});invalidateCached('/api/auth/news/feed');return result;}
export async function getAdminNews(){return post<SchoolNews[]>('/api/admin/news',{initData:WebApp.initData});}
export async function uploadAdminNewsMedia(fileBase64:string,fileName:string,mimeType:string){return post<NewsMediaItem>('/api/admin/news/media',{initData:WebApp.initData,fileBase64,fileName,mimeType});}export async function createAdminNews(title:string,body:string,mediaItems:NewsMediaItem[]=[],visibilityDelayHours=48){return post<SchoolNews>('/api/admin/news/create',{initData:WebApp.initData,title,body,mediaItems,visibilityDelayHours});}
export async function publishAdminNews(newsId:string,published:boolean){return post<Pick<SchoolNews,'id'|'title'|'status'|'published_at'>>('/api/admin/news/publish',{initData:WebApp.initData,newsId,published});}
export async function deleteAdminNews(newsId:string){return post<{id:string;title:string;status:string}>('/api/admin/news/delete',{initData:WebApp.initData,newsId});}

export interface AdminRegistrationRequest{id:string;first_name:string|null;last_name:string|null;nickname:string|null;class_id:string|null;class_name:string|null;registration_status:string;telegram_username:string|null;created_at:string;}
export async function getAdminRegistrationRequests(){return post<AdminRegistrationRequest[]>('/api/admin/registration-requests',{initData:WebApp.initData});}
export async function reviewAdminRegistration(userId:string,decision:'approve'|'reject',reason?:string){return post<{success:true;user:AdminRegistrationRequest}>('/api/admin/registration-requests/review',{initData:WebApp.initData,userId,decision,reason});}

export interface AdminAccessStatus{status:'none'|'pending'|'approved'|'rejected'|'restricted'|'revoked';requestId?:string|null;message?:string|null;role?:string;}
export async function getAdminAccessStatus(){return post<AdminAccessStatus>('/api/auth/admin-access/status',{initData:WebApp.initData});}
export async function checkStudentSession(){return requestPost<AdminAccessStatus>('/api/auth/admin-access/status',{initData:WebApp.initData});}
export async function requestAdminAccess(){return post<{success:true;status:'pending';requestId:string}>('/api/auth/admin-access/request',{initData:WebApp.initData});}
export interface AdminAccessRequest{id:string;user_id:string;message:string|null;status:string;created_at:string;user:{id:string;first_name:string|null;last_name:string|null;nickname:string|null;telegram_username:string|null}|null;}
export interface AdminRoleOption{code:string;title:string;description:string|null;}
export async function getAdminAccessRequests(){return post<{requests:AdminAccessRequest[];roles:AdminRoleOption[]}>('/api/admin/admin-access-requests',{initData:WebApp.initData});}
export async function reviewAdminAccessRequest(requestId:string,decision:'approve'|'reject',roleCode?:string){return post<{success:true;request:AdminAccessRequest}>('/api/admin/admin-access-requests/review',{initData:WebApp.initData,requestId,decision,roleCode});}

export interface StudentTest{id:string;title:string;description:string|null;difficulty:string|null;duration_seconds:number|null;reward_stars:number;subject_id:string|null;class_id:string|null;available_from:string|null;available_until:string|null;allow_retry:boolean;show_answers_after_finish:boolean;question_count:number;class_name:string|null;subjects:{name:string}|null;}
export interface StudentTestQuestion{id:string;question_text:string;image_path:string|null;options:string[];explanation?:string|null;sort_order:number;}
export interface TestAttemptStart{attemptId:string;attemptNumber:number;startedAt:string;serverNow:string;durationSeconds:number|null;questions:StudentTestQuestion[];}
export interface TestAttemptResult{attemptId:string;score:number;correctCount:number;totalQuestions:number;rewardStars:number;alreadyCompleted:boolean;showAnswers:boolean;answers?:{questionId:string;selectedOptionIndex:number|null;correctOptionIndex:number;isCorrect:boolean;explanation:string|null}[];}
export interface TestAttemptExpired{expired:true;message:string;}
export async function getStudentTests(){return cachedPost<StudentTest[]>('/api/auth/tests',{initData:WebApp.initData},30000);}
export async function startStudentTest(testId:string){const result=await post<TestAttemptStart>('/api/auth/tests/start',{initData:WebApp.initData,testId});invalidateCached('/api/auth/profile/summary');return result;}
export async function submitStudentTest(attemptId:string,answers:{questionId:string;selectedOptionIndex:number}[]){const result=await post<TestAttemptResult|TestAttemptExpired>('/api/auth/tests/submit',{initData:WebApp.initData,attemptId,answers});invalidateCached('/api/auth/profile/summary');invalidateCached('/api/auth/home-summary');return result;}

export interface AdminSubject{id:string;name:string;}
export async function getAdminTestSubjects(){return post<AdminSubject[]>('/api/admin/tests/subjects',{initData:WebApp.initData});}
export interface AdminTest{id:string;class_id:string|null;subject_id:string|null;title:string;description:string|null;status:string;duration_seconds:number|null;reward_stars:number;available_from:string|null;available_until:string|null;created_at:string;question_count:number;}
export interface AdminTestQuestionInput{questionText:string;options:string[];correctOptionIndex:number;explanation?:string;}
export async function getAdminTestClasses(){return post<AdminClass[]>('/api/admin/tests/classes',{initData:WebApp.initData});}
export async function getAdminTests(){return post<AdminTest[]>('/api/admin/tests',{initData:WebApp.initData});}
export async function createAdminTest(input:{title:string;description:string;classId:string;subjectId:string;durationSeconds:number;rewardStars:number;questions:AdminTestQuestionInput[]}){return post<AdminTest>('/api/admin/tests/create',{initData:WebApp.initData,...input});}
export async function publishAdminTest(testId:string,published:boolean){return post<Pick<AdminTest,'id'|'title'|'status'>>('/api/admin/tests/publish',{initData:WebApp.initData,testId,published});}
export async function deleteAdminTest(testId:string){return post<{id:string;title:string;status:string}>('/api/admin/tests/delete',{initData:WebApp.initData,testId});}
export interface AdminGame{id:string;code:string;title:string;description:string|null;icon_path:string|null;config:Record<string,unknown>;reward_config:Record<string,unknown>;is_enabled:boolean;updated_at:string;}
export async function getAdminGames(){return post<AdminGame[]>('/api/admin/games',{initData:WebApp.initData});}
export async function toggleAdminGame(gameId:string,isEnabled:boolean){return post<{success:true;game:AdminGame}>('/api/admin/games/toggle',{initData:WebApp.initData,gameId,isEnabled});}
export async function updateAdminGameRewards(gameId:string,baseStars:number,minimumScore:number){return post<{success:true;game:AdminGame}>('/api/admin/games/rewards',{initData:WebApp.initData,gameId,baseStars,minimumScore});}

export interface StudentBook{id:string;title:string;author:string|null;description:string|null;coverPath:string|null;coverUrl:string|null;subject:{name:string}|null;pdfUrl:string|null;pdfDownloadUrl?:string|null;readingRewardStars:number;readingStatus:'reading'|'completed'|null;readingStartedAt:string|null;}
export interface AdminBook{id:string;title:string;author:string|null;description:string|null;cover_path:string|null;subject_id:string|null;reading_reward_stars:number;status:string;created_at:string;}
export async function getStudentBooks(){return cachedPost<StudentBook[]>('/api/auth/books',{initData:WebApp.initData},45000);}
export async function startStudentBookReading(bookId:string){const result=await post<{bookId:string;pdfUrl:string;startedAt:string;alreadyCompleted:boolean}>('/api/auth/books/start',{initData:WebApp.initData,bookId});invalidateCached('/api/auth/books');return result;}
export async function completeStudentBookReading(bookId:string){const result=await post<{success:true;stars:number;bookId:string}>('/api/auth/books/complete',{initData:WebApp.initData,bookId});invalidateCached('/api/auth/books');invalidateCached('/api/auth/home-summary');invalidateCached('/api/auth/profile/summary');return result;}
export async function getAdminBooks(){return post<AdminBook[]>('/api/admin/books',{initData:WebApp.initData});}
export async function createAdminBook(input:{title:string;author:string;description:string;pdfBase64:string;fileName:string;readingRewardStars:number}){return post<{success:true;book:AdminBook}>('/api/admin/books/create',{initData:WebApp.initData,...input});}
export async function publishAdminBook(bookId:string,published:boolean){return post<{success:true;book:AdminBook}>('/api/admin/books/publish',{initData:WebApp.initData,bookId,published});}

export interface StudentGame{id:string;code:string;title:string;description:string|null;iconPath:string|null;rewardStars:number;difficultyRewards:{easy:number;medium:number;hard:number};}
export interface GameChallenge{type:'quiz'|'math'|'sudoku'|'word_search'|'board_puzzle'|'chess';instructions:string;startFen?:string;fromSquare?:string|null;questions?:{id:string;question:string;options:string[]}[];puzzle?:number[][];grid?:string[][];words?:string[];board?:string[][];prompt?:string;}
export type GameDifficulty='easy'|'medium'|'hard';
export interface GameStart{sessionId:string;game:{id:string;code:string;title:string};difficulty:GameDifficulty;rewardStars:number;challenge:GameChallenge;}
export interface GameResult{sessionId:string;score:number;correctCount:number;totalCount:number;rewardStars:number;alreadyCompleted:boolean;review?:{answers?:{questionId:string;selectedOptionIndex:number|null;correctOptionIndex:number;isCorrect:boolean;explanation:string}[];solution?:number[][];correctCells?:number;words?:string[];foundWords?:string[];correctSquare?:string;selectedSquare?:string;outcome?:'win'|'draw'|'loss';moves?:string[];};}
export async function getStudentGames(){return cachedPost<StudentGame[]>('/api/auth/games',{initData:WebApp.initData},60000);}
export async function startStudentGame(gameId:string,difficulty:GameDifficulty='medium'){const result=await post<GameStart>('/api/auth/games/start',{initData:WebApp.initData,gameId,difficulty});invalidateCached('/api/auth/profile/summary');return result;}
export async function finishStudentGame(sessionId:string,submission:Record<string,unknown>){const result=await post<GameResult>('/api/auth/games/finish',{initData:WebApp.initData,sessionId,submission});invalidateCached('/api/auth/profile/summary');invalidateCached('/api/auth/home-summary');return result;}


export interface StudentProfileSummary{
 profile:{id:string;firstName:string|null;lastName:string|null;nickname:string|null;className:string|null;avatarPath:string|null;avatarUrl:string|null;bio:string;profileTheme:'emerald'|'gold'|'classic';selectedBadges:string[];joinedAt:string};
 totalStars:number;schoolRank:number;totalStudents:number;
 level:{name:string;requiredStars:number;nextName:string|null;nextStars:number|null;progress:number;starsRemaining:number};levelPath:{name:string;requiredStars:number;unlocked:boolean}[];
 followers:number;following:number;friends:number;booksRead:number;
 tests:{completed:number;inProgress:{id:string;title:string;startedAt:string;score:number}[];recent:{id:string;title:string;score:number;correctCount:number;totalQuestions:number;finishedAt:string}[]};
 games:{completed:number;inProgress:{id:string;title:string;startedAt:string|null;score:number}[];recent:{id:string;title:string;score:number;finishedAt:string}[]};
 starHistory:{id:string;amount:number;activityType:string;reason:string|null;createdAt:string}[];achievements:{id:string;awardedAt:string;achievement:{id:string;title:string;description:string|null;icon_path:string|null}|null}[];certificates:{id:string;title:string;description:string|null;pdfPath:string|null;issuedAt:string}[];
}
export interface SocialPerson{id:string;firstName:string|null;lastName:string|null;nickname:string|null;className:string|null;classId?:string|null;lastSeenAt?:string|null;relationship?:'friend'|'incoming'|'sent'|'none';isFollowing?:boolean;}
export async function updateStudentProfile(input:{nickname:string;bio:string;profileTheme:'emerald'|'gold'|'classic';selectedBadges:string[];avatarBase64?:string;avatarMimeType?:string;removeAvatar?:boolean}){return post<{success:boolean}>('/api/auth/profile/update',{initData:WebApp.initData,...input});}
export async function getSocialFollows(direction:'followers'|'following'){return post<SocialPerson[]>('/api/auth/social/follows',{initData:WebApp.initData,direction});}
export async function toggleSocialFollow(targetId:string){return post<{success:boolean;following:boolean;followersCount:number}>('/api/auth/social/follow/toggle',{initData:WebApp.initData,targetId});}
export interface SocialRequest{id:string;sender_id:string;receiver_id:string;status:string;created_at:string;user:SocialPerson;}
export interface SocialChat{id:string;user:SocialPerson|null;lastMessage:{body:string|null;messageType:string;createdAt:string;senderId:string}|null;unread:number;}
export interface SocialOverview{friends:SocialPerson[];incoming:SocialRequest[];outgoing:SocialRequest[];chats:SocialChat[];}
export interface ChatMessage{id:string;sender_id:string;message_type:string;body:string|null;file_path?:string|null;mediaUrl?:string|null;reply_to_id?:string|null;forwarded_from_id?:string|null;reply?:{id:string;sender:string;body:string|null;messageType:string}|null;created_at:string;edited_at:string|null;deleted_at:string|null;isRead:boolean;sender:{name:string;nickname:string|null}|null;}
export async function getStudentProfile(){return cachedPost<StudentProfileSummary>('/api/auth/profile/summary',{initData:WebApp.initData},20000);}
export async function getSocialOverview(){return cachedPost<SocialOverview>('/api/auth/social/overview',{initData:WebApp.initData},20000);}
export interface OnlineSchoolStudents{students:SocialPerson[];classes:{id:string;name:string}[];}
export async function getOnlineSchoolStudents(){return post<OnlineSchoolStudents>('/api/auth/social/online',{initData:WebApp.initData});}
export async function searchSocialStudents(search:string){return post<SocialPerson[]>('/api/auth/social/search',{initData:WebApp.initData,search});}
export async function sendSocialFriendRequest(receiverId:string){return post<{success:true;status:'pending'|'accepted'}>('/api/auth/social/friends/request',{initData:WebApp.initData,receiverId});}
export async function respondSocialFriendRequest(requestId:string,decision:'accept'|'decline'){return post<{success:true;status:string}>('/api/auth/social/friends/respond',{initData:WebApp.initData,requestId,decision});}
export interface StudentGroupChat{id:string;name:string;createdBy:string|null;createdAt:string;memberCount:number;members:{id:string;firstName:string|null;lastName:string|null;nickname:string|null}[];lastMessage:{body:string|null;messageType:string;createdAt:string;senderId:string}|null;unread:number;}
export async function getStudentGroups(){return cachedPost<StudentGroupChat[]>('/api/auth/social/groups',{initData:WebApp.initData},15000);}
export async function createStudentGroup(name:string,memberIds:string[]){return post<{success:true;groupId:string;roomId:string}>('/api/auth/social/groups/create',{initData:WebApp.initData,name,memberIds});}
export async function addStudentGroupMembers(roomId:string,memberIds:string[]){return post<{success:true;added:number}>('/api/auth/social/groups/add-members',{initData:WebApp.initData,roomId,memberIds});}
export async function openSocialChat(friendId:string){return post<{roomId:string}>('/api/auth/social/chat/open',{initData:WebApp.initData,friendId});}
export async function getSocialChatMessages(roomId:string){return post<ChatMessage[]>('/api/auth/social/chat/messages',{initData:WebApp.initData,roomId});}
export async function sendSocialChatMessage(roomId:string,body:string,replyToId?:string){return post<{id:string;sender_id:string;message_type:string;body:string;created_at:string}>('/api/auth/social/chat/send',{initData:WebApp.initData,roomId,body,replyToId});}
export async function sendSocialChatMedia(roomId:string,fileBase64:string,fileName:string,mimeType:string,messageType:'image'|'voice'|'file'){return post<ChatMessage>('/api/auth/social/chat/media',{initData:WebApp.initData,roomId,fileBase64,fileName,mimeType,messageType});}
export async function editSocialChatMessage(messageId:string,body:string){return post<{id:string;body:string;edited_at:string}>('/api/auth/social/chat/edit',{initData:WebApp.initData,messageId,body});}
export async function deleteSocialChatMessage(messageId:string){return post<{success:true;id:string}>('/api/auth/social/chat/delete',{initData:WebApp.initData,messageId});}
export async function forwardSocialChatMessage(sourceRoomId:string,targetRoomId:string,messageId:string){return post<{success:true;id:string}>('/api/auth/social/chat/forward',{initData:WebApp.initData,sourceRoomId,targetRoomId,messageId});}
export async function reportSocialChatMessage(messageId:string,reason:string,details=''){return post<{success:true;id:string}>('/api/auth/social/chat/report',{initData:WebApp.initData,messageId,reason,details});}
export async function blockSocialStudent(userId:string){return post<{success:true}>('/api/auth/social/block',{initData:WebApp.initData,userId});}
export async function unblockSocialStudent(userId:string){return post<{success:true}>('/api/auth/social/unblock',{initData:WebApp.initData,userId});}
export interface StudentPost{id:string;author_id:string;caption:string;image_path:string;imageUrl:string|null;created_at:string;likedByMe:boolean;likesCount:number;commentsCount:number;author:{id:string;firstName:string|null;lastName:string|null;nickname:string|null;className:string|null}|null;}
export interface StudentPostComment{id:string;user_id:string;body:string;created_at:string;author:{id:string;name:string;nickname:string|null};mine:boolean;}
export async function getStudentPosts(){return cachedPost<StudentPost[]>('/api/auth/social/posts',{initData:WebApp.initData},15000);}
export async function createStudentPost(caption:string,fileBase64:string,fileName:string,mimeType:string){const result=await post<{success:true;id:string}>('/api/auth/social/posts/create',{initData:WebApp.initData,caption,fileBase64,fileName,mimeType});invalidateCached('/api/auth/social/posts');return result;}
export async function reportStudentPost(postId:string,reason:string,details=''){return post<{success:true;id:string}>('/api/auth/social/posts/report',{initData:WebApp.initData,postId,reason,details});}
export async function deleteStudentPost(postId:string){const result=await post<{success:true;id:string}>('/api/auth/social/posts/delete',{initData:WebApp.initData,postId});invalidateCached('/api/auth/social/posts');return result;}
export async function toggleStudentPostLike(postId:string){const result=await post<{postId:string;liked:boolean;likesCount:number}>('/api/auth/social/posts/like',{initData:WebApp.initData,postId});invalidateCached('/api/auth/social/posts');return result;}
export async function getStudentPostComments(postId:string){return cachedPost<StudentPostComment[]>('/api/auth/social/posts/comments',{initData:WebApp.initData,postId},10000);}
export async function addStudentPostComment(postId:string,body:string){const result=await post<{success:true;id:string}>('/api/auth/social/posts/comment',{initData:WebApp.initData,postId,body});invalidateCached('/api/auth/social/posts/comments');invalidateCached('/api/auth/social/posts');return result;}
export interface SupportConversation{id:string;student_id:string;room_id:string;status:'open'|'closed';subject:string;created_at:string;updated_at:string;closed_at:string|null;student:{id:string;firstName:string|null;lastName:string|null;nickname:string|null;telegramUsername:string|null;className:string|null}|null;lastMessage:{body:string|null;messageType:string;createdAt:string;senderId:string}|null;unread:number;}
export interface SupportThread{conversation:{id:string;room_id:string;student_id:string;status:'open'|'closed';subject:string};student?:{id:string;first_name:string|null;last_name:string|null;nickname:string|null}|null;messages:ChatMessage[];}
export async function openStudentSupport(){return post<{id:string;student_id:string;room_id:string;status:'open'|'closed';subject:string;updated_at:string}>('/api/auth/social/support/open',{initData:WebApp.initData});}
export async function getStudentSupportMessages(){return post<{conversation:SupportThread['conversation']|null;messages:ChatMessage[]}>('/api/auth/social/support/messages',{initData:WebApp.initData});}
export async function sendStudentSupportMessage(body:string){return post<{success:true;id:string;created_at:string}>('/api/auth/social/support/send',{initData:WebApp.initData,body});}
export interface AdminModerationReport{id:string;reporter_id:string;reported_user_id:string|null;message_id:string|null;post_id:string|null;reason:string;details:string|null;status:string;resolution:string|null;created_at:string;reporter:{id:string;name:string}|null;reportedUser:{id:string;name:string}|null;post:{id:string;caption:string;status:string;imageUrl:string|null}|null;message:{id:string;body:string|null;messageType:string;deleted:boolean}|null;}
export async function getAdminModerationReports(){return post<AdminModerationReport[]>('/api/admin/moderation/reports',{initData:WebApp.initData});}
export async function reviewAdminModerationReport(reportId:string,decision:'resolved'|'rejected',resolution=''){return post<{id:string;status:string}>('/api/admin/moderation/review',{initData:WebApp.initData,reportId,decision,resolution});}
export interface AdminStudentChatMessage{id:string;senderId:string;messageType:string;body:string|null;createdAt:string;editedAt:string|null;isMine:boolean;isRead:boolean;}
export interface AdminStudentChatThread{student:{id:string;firstName:string|null;lastName:string|null;nickname:string|null};messages:AdminStudentChatMessage[];}
export async function openAdminStudentChat(studentId:string){return post<{roomId:string;student:AdminStudentChatThread['student']}>('/api/admin/students/chat/open',{initData:WebApp.initData,studentId});}
export async function getAdminStudentChatMessages(roomId:string){return post<AdminStudentChatThread>('/api/admin/students/chat/messages',{initData:WebApp.initData,roomId});}
export async function sendAdminStudentChatMessage(roomId:string,body:string){return post<{success:true;messageId:string}>('/api/admin/students/chat/send',{initData:WebApp.initData,roomId,body});}

export async function getAdminSupportConversations(){return post<SupportConversation[]>('/api/admin/support/conversations',{initData:WebApp.initData});}
export async function getAdminSupportMessages(conversationId:string){return post<SupportThread>('/api/admin/support/messages',{initData:WebApp.initData,conversationId});}
export async function sendAdminSupportReply(conversationId:string,body:string){return post<{success:true;id:string;created_at:string}>('/api/admin/support/reply',{initData:WebApp.initData,conversationId,body});}
export async function setAdminSupportStatus(conversationId:string,status:'open'|'closed'){return post<{id:string;status:'open'|'closed'}>('/api/admin/support/status',{initData:WebApp.initData,conversationId,status});}


export interface ZakovatPerson{id:string;firstName:string|null;lastName:string|null;nickname:string|null;className:string|null;lastSeenAt?:string|null;isOnline?:boolean;name?:string;isTeamMember?:boolean;teamName?:string|null;invitationPending?:boolean;}
export interface ZakovatTeam{id:string;name:string;description:string|null;logo_path:string|null;captain_user_id:string;status:string;admin_note:string|null;created_at:string;myRole?:string;memberCount:number;members:(ZakovatPerson&{role:string})[];chatRoomId:string|null;}
export interface ZakovatCompetition{id:string;title:string;description:string|null;status:string;starts_at:string|null;question_count:number;min_teams:number;max_teams:number;created_at:string;}
export interface ZakovatOverview{enabled:boolean;optedIn:boolean;teams:ZakovatTeam[];pendingInvitations:{id:string;createdAt:string;team:{id:string;name:string;description:string|null;captain_user_id:string;status:string}|null}[];competitions:ZakovatCompetition[];liveCompetition:any;history:{competition_id:string;team_id:string;place:number;total_points:number;stars_per_member:number;awarded_at:string|null;competition_title:string;team_name:string}[];}
export async function getStudentZakovat(){return post<ZakovatOverview>('/api/auth/zakovat/overview',{initData:WebApp.initData});}
export async function setStudentZakovatOptIn(enabled:boolean){return post<{success:true;optedIn:boolean}>('/api/auth/zakovat/opt-in',{initData:WebApp.initData,enabled});}
export async function searchZakovatStudents(search:string){return post<ZakovatPerson[]>('/api/auth/zakovat/search',{initData:WebApp.initData,search});}
export async function createZakovatTeam(name:string,description:string){return post<{success:true;team:{id:string;name:string;status:string}}>('/api/auth/zakovat/teams/create',{initData:WebApp.initData,name,description});}
export async function inviteZakovatMember(teamId:string,invitedUserId:string){return post('/api/auth/zakovat/teams/invite',{initData:WebApp.initData,teamId,invitedUserId});}
export async function respondZakovatInvitation(invitationId:string,decision:'accept'|'decline'){return post('/api/auth/zakovat/invitations/respond',{initData:WebApp.initData,invitationId,decision});}
export async function submitZakovatTeam(teamId:string){return post('/api/auth/zakovat/teams/submit',{initData:WebApp.initData,teamId});}
export async function submitZakovatAnswer(questionId:string,answerText:string){return post('/api/auth/zakovat/answers/submit',{initData:WebApp.initData,questionId,answerText});}
export interface AdminZakovatDashboard{teams:{id:string;name:string;status:string;captain_user_id:string;created_at:string;members:ZakovatPerson[]}[];competitions:ZakovatCompetition[];}
export interface AdminZakovatQuestion{id:string;competition_id:string;sort_order:number;question_text:string;correct_answer:string;image_path:string|null;imageUrl:string|null;time_limit_seconds:number;points:number;answer_mode:'manual'|'exact';}
export interface AdminZakovatDetail{competition:any;questions:AdminZakovatQuestion[];teams:{id:string;name:string;captain_user_id:string;status:string}[];rounds:any[];answers:any[];results:{team_id:string;place:number;total_points:number;stars_per_member:number;team:{id:string;name:string}|null}[];}
export async function getAdminZakovat(){return post<AdminZakovatDashboard>('/api/admin/zakovat',{initData:WebApp.initData});}
export async function reviewAdminZakovatTeam(teamId:string,decision:'approve'|'reject',note=''){return post('/api/admin/zakovat/teams/review',{initData:WebApp.initData,teamId,decision,note});}
export async function createAdminZakovatCompetition(input:{title:string;description:string;questionCount:number;minTeams:number;maxTeams:number;firstPlaceStars:number;secondPlaceStars:number;thirdPlaceStars:number;startsAt?:string}){return post<ZakovatCompetition>('/api/admin/zakovat/competitions/create',{initData:WebApp.initData,...input});}
export async function saveAdminZakovatQuestion(input:{competitionId:string;questionId?:string;questionText:string;correctAnswer:string;timeLimitSeconds:number;points:number;answerMode:'manual'|'exact';imageBase64?:string;fileName?:string;removeImage?:boolean}){return post<AdminZakovatQuestion>('/api/admin/zakovat/questions/save',{initData:WebApp.initData,...input});}
export async function deleteAdminZakovatQuestion(questionId:string){return post('/api/admin/zakovat/questions/delete',{initData:WebApp.initData,questionId});}
export async function assignAdminZakovatTeams(competitionId:string,teamIds:string[]){return post('/api/admin/zakovat/teams/assign',{initData:WebApp.initData,competitionId,teamIds});}
export async function startAdminZakovatCompetition(competitionId:string){return post('/api/admin/zakovat/competitions/start',{initData:WebApp.initData,competitionId});}
export async function openAdminZakovatQuestion(competitionId:string,questionId:string){return post('/api/admin/zakovat/questions/open',{initData:WebApp.initData,competitionId,questionId});}
export async function getAdminZakovatCompetition(competitionId:string){return post<AdminZakovatDetail>('/api/admin/zakovat/competition',{initData:WebApp.initData,competitionId});}
export async function reviewAdminZakovatAnswer(answerId:string,isCorrect:boolean,points:number){return post('/api/admin/zakovat/answers/review',{initData:WebApp.initData,answerId,isCorrect,points});}
export async function cancelAdminZakovatCompetition(competitionId:string){return post<{success:true;status:'cancelled'}>('/api/admin/zakovat/competitions/cancel',{initData:WebApp.initData,competitionId});}
export async function finalizeAdminZakovatCompetition(competitionId:string,places:{teamId:string;place:number}[]){return post('/api/admin/zakovat/competitions/finalize',{initData:WebApp.initData,competitionId,places});}
