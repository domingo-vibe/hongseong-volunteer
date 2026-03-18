import React, { useState, useEffect, useMemo } from 'react';
import { initializeApp } from 'firebase/app';
import { 
  getFirestore, 
  collection, 
  doc, 
  setDoc, 
  getDoc, 
  updateDoc, 
  onSnapshot,
  deleteDoc,
  increment,
  arrayUnion,
  arrayRemove
} from 'firebase/firestore';
import { 
  getAuth, 
  signInAnonymously, 
  signInWithCustomToken, 
  onAuthStateChanged 
} from 'firebase/auth';
import { 
  User, 
  Lock, 
  Calendar as CalendarIcon, 
  Users, 
  Settings, 
  LogOut, 
  CheckCircle, 
  AlertCircle, 
  RefreshCw, 
  UserPlus, 
  ArrowLeft, 
  ChevronLeft, 
  ChevronRight, 
  X, 
  MapPin, 
  ClipboardList, 
  ChevronRightCircle,
  Filter,
  ShieldAlert,
  PlusCircle,
  MessageSquare,
  Edit,
  Trash2,
  ListChecks,
  Search,
  TrendingUp,
  Award,
  Info,
  Handshake,
  UserMinus,
  Crown,
  UserCheck,
  Undo2,
  CheckSquare,
  Download
} from 'lucide-react';

// 직접 입력해주신 실제 Firebase 설정
const firebaseConfig = {
  apiKey: "AIzaSyCGsBonnIkRbL7SdTLOSFg48bs1FhUNo9M",
  authDomain: "hs-web-project1.firebaseapp.com",
  projectId: "hs-web-project1",
  storageBucket: "hs-web-project1.firebasestorage.app",
  messagingSenderId: "1081579966642",
  appId: "1:1081579966642:web:7d1e3e2b11e79f571eb9ab",
  measurementId: "G-ZMYQXY8REF"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = 'hongseong-volunteer-2026-v3'; // 깃허브 웹 배포용 고정 앱 ID

// 2026 Holidays & Academic Schedule
const HOLIDAYS_2026 = {
  '2026-01-01': '신정', '2026-02-16': '설날', '2026-02-17': '설날', '2026-02-18': '설날',
  '2026-03-01': '삼일절', '2026-03-02': '대체공휴일', '2026-05-01': '개교 기념일',
  '2026-05-04': '재량휴업일', '2026-05-05': '어린이날', '2026-05-24': '부처님오신날',
  '2026-05-25': '대체공휴일', '2026-06-03': '지방선거', '2026-06-06': '현충일',
  '2026-08-15': '광복절', '2026-08-17': '대체공휴일', '2026-09-24': '추석',
  '2026-09-25': '추석', '2026-09-26': '추석', '2026-10-03': '개천절',
  '2026-10-05': '대체공휴일', '2026-10-09': '한글날', '2026-12-25': '성탄절'
};

export default function App() {
  const [user, setUser] = useState(null);
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState('login'); 
  
  const [studentId, setStudentId] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [message, setMessage] = useState({ text: '', type: '' });

  // Custom Confirm Modal State
  const [confirmAction, setConfirmAction] = useState(null);

  // Team States
  const [myTeam, setMyTeam] = useState(null);
  const [teamInvites, setTeamInvites] = useState([]);
  const [searchId, setSearchId] = useState('');

  // Calendar & Selection States
  const [currentDate, setCurrentDate] = useState(new Date(2026, 2, 1));
  const [reservations, setReservations] = useState({});
  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedProgram, setSelectedProgram] = useState(null);
  const [allStudents, setAllStudents] = useState([]);
  
  // Admin States
  const [adminTab, setAdminTab] = useState('reservations'); 
  const [classFilter, setClassFilter] = useState('all'); 
  const [resClassFilter, setResClassFilter] = useState('all');
  const [adminSearchQuery, setAdminSearchQuery] = useState(''); 
  const [memberSearchQuery, setMemberSearchQuery] = useState('');
  const [selectedResRows, setSelectedResRows] = useState([]); 
  const [selectedMemberRows, setSelectedMemberRows] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState(null); 
  const [studentDetailTab, setStudentDetailTab] = useState('overall');
  const [pointInput, setPointInput] = useState(0);

  const [programs, setPrograms] = useState([]);
  const [programAction, setProgramAction] = useState(null); 

  const staticAreas = [
    { id: 'area_1', title: '서쪽계단+현관' }, { id: 'area_2', title: '중앙계단' },
    { id: 'area_3', title: '중앙현관+AI복도' }, { id: 'area_4', title: '동쪽계단+현관' },
    { id: 'area_5', title: '5반 옆 연결통로' }
  ];

  // 1. Auth initialization (오류를 무시하고 앱을 진행하도록 수정)
  useEffect(() => {
    const initAuth = async () => {
      try {
        await signInAnonymously(auth);
      } catch (err) { 
        console.warn("익명 로그인이 꺼져있습니다. Firestore 보안 규칙이 허용되어 있다면 앱은 정상 작동합니다.", err.message); 
        // 에러가 발생해도 화면 렌더링을 막지 않고 통과시킵니다.
        setLoading(false); 
      }
    };
    
    initAuth();
    
    const unsubscribe = onAuthStateChanged(auth, (u) => { 
      setUser(u); 
      setLoading(false);
    });
    
    return () => unsubscribe();
  }, []);

  // 2. Data Sync
  useEffect(() => {
    // Firebase Auth(익명로그인) 성공 여부와 무관하게 데이터를 호출합니다.
    const handleDbError = (err) => {
      console.error("DB Error:", err);
      if (err.code === 'permission-denied') {
        setMessage({ text: 'DB 접근 권한 오류: Firebase Firestore 규칙을 확인해주세요.', type: 'error' });
      }
    };

    const unsubRes = onSnapshot(collection(db, 'artifacts', appId, 'public', 'data', 'reservations'), (s) => {
      const data = {}; s.docs.forEach(doc => { data[doc.id] = doc.data(); });
      setReservations(data);
    }, handleDbError);

    const unsubProg = onSnapshot(collection(db, 'artifacts', appId, 'public', 'data', 'programs'), (s) => {
      setPrograms(s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a,b) => a.createdAt?.localeCompare(b.createdAt)));
    }, handleDbError);

    const unsubStudents = onSnapshot(collection(db, 'artifacts', appId, 'public', 'data', 'users'), (s) => {
      const studs = s.docs.map(d => ({ id: d.id, ...d.data() }));
      setAllStudents(studs);
      if (userData?.studentId && userData.studentId !== 'admin') {
        const me = studs.find(st => st.studentId === userData.studentId);
        if (me) setUserData(me);
      }
    }, handleDbError);

    const unsubTeams = onSnapshot(collection(db, 'artifacts', appId, 'public', 'data', 'teams'), (s) => {
      const allTeams = s.docs.map(d => ({ id: d.id, ...d.data() }));
      const myT = allTeams.find(t => t.leaderId === userData?.studentId || t.memberIds?.includes(userData?.studentId));
      setMyTeam(myT || null);
      const invites = allTeams.filter(t => t.pendingInvites?.includes(userData?.studentId));
      setTeamInvites(invites);
    }, handleDbError);

    return () => { unsubRes(); unsubProg(); unsubStudents(); unsubTeams(); };
  }, [userData?.studentId, view]);

  const showMessage = (text, type = 'info') => {
    setMessage({ text, type });
    setTimeout(() => setMessage({ text: '', type: '' }), 3000);
  };

  // --- Handlers ---
  const handleLogin = async (e) => {
    e.preventDefault();
    if (!studentId || !password) return showMessage('정보를 입력해주세요.', 'error');
    if (studentId === 'admin' && password === 'ghdtjdch1!') {
      setUserData({ studentId: 'admin', role: 'admin' });
      setView('admin_home');
      return;
    }
    try {
      const userDoc = await getDoc(doc(db, 'artifacts', appId, 'public', 'data', 'users', studentId));
      if (userDoc.exists()) {
        const data = userDoc.data();
        if (data.password === password) {
          setUserData(data);
          // 비밀번호가 학번과 동일하면(초기화 상태) 비밀번호 변경 창으로 강제 이동
          if (data.password === studentId) setView('reset_password');
          else setView('selection');
        } else showMessage('비밀번호가 틀렸습니다.', 'error');
      } else showMessage('가입되지 않은 학번입니다.', 'error');
    } catch (err) { showMessage('로그인 오류', 'error'); }
  };

  const handleSignUp = async (e) => {
    e.preventDefault();
    
    // 4자리 학번 검증 (학년1 + 반1 + 번호2)
    const isNumeric = /^\d+$/.test(studentId);
    if (!studentId || studentId.length !== 4 || !isNumeric) {
      return showMessage('학번 4자리를 정확히 입력하세요. (예: 6학년 1반 5번 -> 6105)', 'error');
    }

    // 학년(첫 번째 자리) 6학년 제한 검증
    if (studentId[0] !== '6') {
      return showMessage('6학년만 가입할 수 있습니다. 학번의 첫 자리를 6으로 입력해주세요.', 'error');
    }

    // 반(두 번째 자리) 1~5반 제한 검증
    const classNum = parseInt(studentId[1], 10);
    if (classNum < 1 || classNum > 5) {
      return showMessage('반은 1반부터 5반까지만 입력 가능합니다. 학번을 다시 확인해주세요.', 'error');
    }

    if (!password || password.length !== 4 || !/^\d+$/.test(password)) {
      return showMessage('비밀번호 숫자 4자리를 입력하세요.', 'error');
    }

    try {
      const userDocRef = doc(db, 'artifacts', appId, 'public', 'data', 'users', studentId);
      const userDoc = await getDoc(userDocRef);
      if (userDoc.exists()) return showMessage('이미 가입된 학번입니다.', 'error');
      await setDoc(userDocRef, { studentId, password, role: 'student', volunteerScore: 0, createdAt: new Date().toISOString() });
      showMessage('가입 완료! 로그인 해주세요.', 'success');
      setView('login');
    } catch (err) { showMessage('가입 오류', 'error'); }
  };

  const handlePasswordReset = async (e) => {
    e.preventDefault();
    if (newPassword.length !== 4 || isNaN(newPassword)) return showMessage('숫자 4자리 비밀번호를 입력하세요.', 'error');
    try {
      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'users', userData.studentId), { password: newPassword });
      showMessage('비밀번호가 재설정되었습니다.', 'success');
      setView('selection');
    } catch (err) { showMessage('재설정 실패', 'error'); }
  };

  // --- Team Logic ---
  const handleCreateTeam = async () => {
    try {
      const teamId = `team_${Date.now()}`;
      await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'teams', teamId), {
        leaderId: userData.studentId, memberIds: [], pendingInvites: [], dissolutionVotes: {}, status: 'active', createdAt: new Date().toISOString()
      });
      showMessage('팀이 생성되었습니다. (최대 3인)', 'success');
    } catch (err) { showMessage('팀 생성 실패'); }
  };

  const handleInviteMember = async () => {
    if (!searchId || searchId === userData.studentId) return showMessage('학번을 확인하세요.', 'error');
    
    // 같은 반 검증 로직 추가 (학번의 두 번째 자리가 일치하는지 확인)
    if (searchId.length === 4 && searchId[1] !== userData.studentId[1]) {
      return showMessage('같은 반 학생만 팀원으로 초대할 수 있습니다.', 'error');
    }

    const currentTotal = 1 + (myTeam.memberIds?.length || 0) + (myTeam.pendingInvites?.length || 0);
    if (currentTotal >= 3) return showMessage('최대 3명까지만 가능합니다.', 'error');
    try {
      const targetDoc = await getDoc(doc(db, 'artifacts', appId, 'public', 'data', 'users', searchId));
      if (!targetDoc.exists()) return showMessage('해당 ID가 존재하지 않습니다.', 'error');
      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'teams', myTeam.id), { pendingInvites: arrayUnion(searchId) });
      showMessage('초대장을 보냈습니다.', 'success');
      setSearchId('');
    } catch (err) { showMessage('실패', 'error'); }
  };

  const cleanupTeamFutureReservations = async (teamIdToClean) => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;

    const updates = [];
    Object.keys(reservations).forEach(docKey => {
      const dateStr = docKey.substring(0, 10);
      if (dateStr >= tomorrowStr) {
        const res = reservations[docKey];
        let changed = false;
        const newData = { ...res };

        if (newData.shim?.isTeamBooking && newData.shim?.teamId === teamIdToClean) {
          delete newData.shim;
          changed = true;
        }
        if (newData.lunch?.isTeamBooking && newData.lunch?.teamId === teamIdToClean) {
          delete newData.lunch;
          changed = true;
        }

        if (changed) {
          updates.push({ docId: docKey, newData });
        }
      }
    });

    const promises = updates.map(update => {
      if (Object.keys(update.newData).length === 0 || (!update.newData.shim && !update.newData.lunch)) {
        return deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'reservations', update.docId));
      } else {
        return setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'reservations', update.docId), update.newData);
      }
    });

    await Promise.all(promises);
  };

  const handleAcceptInvite = async (teamId) => {
    try { 
      if (myTeam && myTeam.leaderId === userData.studentId && myTeam.memberIds.length === 0) {
        await cleanupTeamFutureReservations(myTeam.id);
        await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'teams', myTeam.id));
      }
      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'teams', teamId), { 
        pendingInvites: arrayRemove(userData.studentId), 
        memberIds: arrayUnion(userData.studentId) 
      }); 
      showMessage('팀 합류 완료', 'success'); 
    } catch (err) { showMessage('실패', 'error'); }
  };

  const handleDeclineInvite = async (teamId) => {
    try { await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'teams', teamId), { pendingInvites: arrayRemove(userData.studentId) }); showMessage('초대 거절'); } catch (err) { showMessage('실패', 'error'); }
  };

  const handleCancelTeamMaking = () => {
    setConfirmAction({
      message: '팀 구성을 중단하고 팀을 해체하시겠습니까?\n보냈던 초대도 모두 취소됩니다.',
      onConfirm: async () => {
        try {
          await cleanupTeamFutureReservations(myTeam.id);
          await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'teams', myTeam.id));
          showMessage('팀 해체 완료 및 내일 이후의 팀 예약이 자동 삭제되었습니다.');
        } catch (err) { showMessage('취소 실패'); }
      }
    });
  };

  const handleRequestDissolution = async () => {
    try { await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'teams', myTeam.id), { status: 'dissolving', dissolutionVotes: { [userData.studentId]: true } }); showMessage('해체 요청됨', 'info'); } catch (err) { showMessage('실패', 'error'); }
  };

  const handleVoteDissolution = async (agree) => {
    try {
      if (!agree) { await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'teams', myTeam.id), { status: 'active', dissolutionVotes: {} }); return showMessage('해체 무효화'); }
      const updatedVotes = { ...myTeam.dissolutionVotes, [userData.studentId]: true };
      const allMembers = [myTeam.leaderId, ...myTeam.memberIds];
      if (allMembers.every(id => updatedVotes[id] === true)) { 
        await cleanupTeamFutureReservations(myTeam.id);
        await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'teams', myTeam.id)); 
        showMessage('팀이 해체되었으며, 내일 이후의 팀 예약이 자동 삭제되었습니다.', 'success'); 
      }
      else { await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'teams', myTeam.id), { dissolutionVotes: updatedVotes }); showMessage('동의 완료'); }
    } catch (err) { showMessage('실패', 'error'); }
  };

  // --- Core Reservation Logic ---
  const toggleReservation = async (dateStr, type, targetProgramId = null) => {
    const pId = targetProgramId || selectedProgram?.id;
    const allCurrentProgs = [...staticAreas, ...programs];
    const pTitle = allCurrentProgs.find(p => p.id === pId)?.title || selectedProgram?.title;

    const isInTeam = myTeam && myTeam.status === 'active' && (myTeam.leaderId === userData.studentId || myTeam.memberIds?.includes(userData.studentId));
    if (isInTeam && myTeam.leaderId !== userData.studentId && userData.role !== 'admin') {
      return showMessage('팀 리더만 신청 및 취소가 가능합니다.', 'error');
    }

    const docId = `${dateStr}_${pId}`;
    const res = reservations[docId] || {};
    const slot = res[type];

    if (slot) {
      const canCancel = slot.studentId === userData.studentId || slot.teamMemberIds?.includes(userData.studentId) || userData.role === 'admin';
      if (canCancel) {
        setConfirmAction({
          message: '선택하신 예약 내역을 정말 삭제(취소)하시겠습니까?',
          onConfirm: async () => {
            const newData = { ...res }; 
            delete newData[type];
            if (Object.keys(newData).length === 0 || (!newData.shim && !newData.lunch)) {
              await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'reservations', docId));
            } else {
              await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'reservations', docId), newData);
            }
            showMessage('삭제(취소)되었습니다.', 'success');
          }
        });
      } else {
        showMessage('권한이 없습니다.', 'error');
      }
    } else {
      const myId = userData.studentId;
      const myTeamIds = isInTeam ? [myTeam.leaderId, ...myTeam.memberIds] : [myId];

      const isAlreadyBookedToday = Object.keys(reservations).some(key => {
        if (!key.startsWith(dateStr + "_")) return false;
        const dayRes = reservations[key];
        const shimBooked = dayRes.shim && (myTeamIds.includes(dayRes.shim.studentId) || dayRes.shim.teamMemberIds?.some(tid => myTeamIds.includes(tid)));
        const lunchBooked = dayRes.lunch && (myTeamIds.includes(dayRes.lunch.studentId) || dayRes.lunch.teamMemberIds?.some(tid => myTeamIds.includes(tid)));
        return shimBooked || lunchBooked;
      });

      if (isAlreadyBookedToday && userData.role !== 'admin') {
        return showMessage('하루에 한 번만 신청 가능합니다.', 'error');
      }

      const bookingData = { studentId: myId, programId: pId, programTitle: pTitle, timestamp: new Date().toISOString(), completedUsers: [] };
      if (isInTeam) { 
        bookingData.isTeamBooking = true; 
        bookingData.teamId = myTeam.id; 
        bookingData.teamMemberIds = myTeamIds; 
      }
      await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'reservations', docId), { ...res, [type]: bookingData });
      showMessage('예약 완료!');
    }
  };

  // 실천 완료 체크 함수
  const toggleCompletion = async (dateStr, type, pId) => {
    // 날짜 검증: 현재 날짜 이후에만 실천 완료 가능
    const [y, m, d] = dateStr.split('-');
    const resDate = new Date(y, m - 1, d);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (resDate > today) {
      return showMessage('아직 봉사 날짜가 되지 않았습니다. 당일 이후에 체크해주세요.', 'error');
    }

    const docId = `${dateStr}_${pId}`;
    const res = reservations[docId];
    if (!res || !res[type]) return;

    const slot = res[type];
    const completedUsers = slot.completedUsers || [];
    const isCompleted = completedUsers.includes(userData.studentId);
    
    // 팀 단위 신청 여부 및 리더 확인
    const isTeam = slot.isTeamBooking;
    const isLeader = slot.studentId === userData.studentId;

    if (isTeam && !isLeader) {
      return showMessage('팀 리더만 실천 확인을 할 수 있습니다.', 'error');
    }

    let newCompletedUsers;
    if (isCompleted) {
      // 실천 취소 시
      if (isTeam) {
        newCompletedUsers = completedUsers.filter(id => !slot.teamMemberIds.includes(id));
      } else {
        newCompletedUsers = completedUsers.filter(id => id !== userData.studentId);
      }
    } else {
      // 실천 완료 시
      if (isTeam) {
        newCompletedUsers = Array.from(new Set([...completedUsers, ...slot.teamMemberIds]));
      } else {
        newCompletedUsers = [...completedUsers, userData.studentId];
      }
    }

    try {
      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'reservations', docId), {
        [`${type}.completedUsers`]: newCompletedUsers
      });
      showMessage(isCompleted ? '실천 확인이 취소되었습니다.' : '봉사 실천이 확인되었습니다! 참 잘했어요🎉', 'success');
    } catch (err) {
      showMessage('오류가 발생했습니다.', 'error');
    }
  };

  // --- Admin Logic ---
  const handleAdminMassDelete = () => {
    if (selectedResRows.length === 0) return;
    setConfirmAction({
      message: `선택한 ${selectedResRows.length}개의 내역을 정말로 일괄 삭제하시겠습니까?`,
      onConfirm: async () => {
        try {
          const updates = {};
          selectedResRows.forEach(rowId => {
            const parts = rowId.split('__');
            const type = parts.pop();
            const date = parts[0];
            const pId = parts.slice(1).join('__'); 
            const docId = `${date}_${pId}`;
            
            if (!updates[docId]) {
              updates[docId] = { ...(reservations[docId] || {}) };
            }
            delete updates[docId][type];
          });

          for (const docId of Object.keys(updates)) {
            const newData = updates[docId];
            if (Object.keys(newData).length === 0 || (!newData.shim && !newData.lunch)) {
              await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'reservations', docId));
            } else {
              await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'reservations', docId), newData);
            }
          }
          setSelectedResRows([]); 
          showMessage('일괄 삭제 완료', 'success');
        } catch (err) { showMessage('오류 발생', 'error'); }
      }
    });
  };

  const seedDefaultPrograms = async () => {
    try {
      await Promise.all(staticAreas.map(area => 
        setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'programs', area.id), {
          title: area.title,
          createdAt: new Date().toISOString(),
          isDeleted: false
        }, { merge: true })
      ));
      showMessage('기본 항목이 안전하게 등록되었습니다.', 'success');
    } catch (err) { showMessage('등록 실패', 'error'); }
  };

  const adminResetStudentPassword = (targetId) => {
    setConfirmAction({
      message: `${targetId} 학생의 비밀번호를 학번과 동일하게 초기화하시겠습니까?\n(초기화 후 해당 학생이 로그인하면 비밀번호 재설정 창이 나타납니다.)`,
      onConfirm: async () => {
        try {
          await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'users', targetId), { password: targetId });
          showMessage(`${targetId} 학생의 비밀번호가 학번으로 초기화되었습니다.`, 'success');
        } catch (err) { 
          showMessage('초기화 실패', 'error'); 
        }
      }
    });
  };

  const handleAdminMassDeleteUsers = () => {
    if (selectedMemberRows.length === 0) return showMessage('삭제할 회원을 먼저 선택해주세요.', 'info');
    
    setConfirmAction({
      message: `선택한 ${selectedMemberRows.length}명의 학생(회원) 계정을 정말로 삭제하시겠습니까?\n이 작업은 절대 되돌릴 수 없습니다!`,
      onConfirm: async () => {
        try {
          const deletePromises = selectedMemberRows.map(studentId => 
            deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'users', studentId))
          );
          await Promise.all(deletePromises);
          setSelectedMemberRows([]);
          showMessage('선택한 회원이 성공적으로 삭제되었습니다.', 'success');
        } catch (err) {
          showMessage('회원 삭제 중 오류가 발생했습니다.', 'error');
        }
      }
    });
  };

  const handleGrantPoints = async () => {
    try {
      await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'users', selectedStudentId), { volunteerScore: increment(Number(pointInput)) });
      showMessage('반영되었습니다.', 'success');
      setPointInput(0);
    } catch (err) { showMessage('실패', 'error'); }
  };

  const exportMembersToCSV = () => {
    const months = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
    const monthlyHeaders = months.flatMap(m => [`${m}월 신청(건)`, `${m}월 실천(건)`]);
    const headers = ['학번', '반', '보유 점수', '총 신청(건)', '총 실천 완료(건)', ...monthlyHeaders];
    
    const csvData = filteredStudents.map(student => {
      const studentRes = allReservationsFlattened.filter(r => r.actualOwner === student.studentId);
      const applied = studentRes.length;
      const completed = studentRes.filter(r => r.isCompleted).length;
      
      const monthlyData = months.flatMap(m => {
        const monthStr = `2026-${m.toString().padStart(2, '0')}`;
        const monthRes = studentRes.filter(r => r.date.startsWith(monthStr));
        const mApplied = monthRes.length;
        const mCompleted = monthRes.filter(r => r.isCompleted).length;
        return [mApplied, mCompleted];
      });

      return [student.studentId, `${student.studentId[1]}반`, student.volunteerScore || 0, applied, completed, ...monthlyData].join(',');
    });
    
    // 엑셀에서 한글이 깨지지 않도록 UTF-8 BOM(\uFEFF) 추가
    const csvContent = '\uFEFF' + [headers.join(','), ...csvData].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `홍성초_봉사활동_실적_${classFilter === 'all' ? '전체' : classFilter + '반'}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const executeProgramAction = async () => {
    try {
      if (programAction.type === 'ADD') {
        const id = `prog_${Date.now()}`;
        await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'programs', id), { title: programAction.payload.title, createdAt: new Date().toISOString(), isDeleted: false });
      } else if (programAction.type === 'EDIT') {
        await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'programs', programAction.payload.id), { title: programAction.payload.title, createdAt: programAction.payload.createdAt || new Date().toISOString(), isDeleted: false }, { merge: true });
      } else if (programAction.type === 'DELETE') {
        // Delete program directly since the modal itself served as confirmation
        await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'programs', programAction.payload.id), { ...programAction.payload, isDeleted: true }, { merge: true });
      }
      setProgramAction(null); 
      showMessage(programAction.type === 'DELETE' ? '삭제되었습니다.' : '처리되었습니다.', 'success');
    } catch (err) { showMessage('오류 발생'); }
  };

  // --- Data Memos ---
  const displayPrograms = useMemo(() => {
    const activePrograms = programs.filter(p => !p.isDeleted);
    const dbIds = new Set(programs.map(p => p.id));
    const uniqueStatic = staticAreas.filter(area => !dbIds.has(area.id));
    return [...uniqueStatic, ...activePrograms];
  }, [programs]);

  const allReservationsFlattened = useMemo(() => {
    const list = [];
    Object.keys(reservations).forEach(docKey => {
      const res = reservations[docKey];
      const date = docKey.substring(0, 10);
      const pId = docKey.substring(11);
      ['shim', 'lunch'].forEach(type => {
        if (res[type]) {
          const baseData = { date, type, pId, ...res[type], rowId: `${date}__${pId}__${type}` };
          const completedUsers = res[type].completedUsers || [];
          
          if (res[type].isTeamBooking && res[type].teamMemberIds) {
            res[type].teamMemberIds.forEach(mid => { 
              list.push({ 
                ...baseData, 
                actualOwner: mid, 
                uniqueKey: `${baseData.rowId}_${mid}`,
                isCompleted: completedUsers.includes(mid)
              }); 
            });
          } else { 
            list.push({ 
              ...baseData, 
              actualOwner: res[type].studentId, 
              uniqueKey: `${baseData.rowId}_${res[type].studentId}`,
              isCompleted: completedUsers.includes(res[type].studentId)
            }); 
          }
        }
      });
    });
    return list.sort((a, b) => b.date.localeCompare(a.date));
  }, [reservations]);

  const adminGroupedReservations = useMemo(() => {
    const list = [];
    Object.keys(reservations).forEach(docKey => {
      const res = reservations[docKey];
      const date = docKey.substring(0, 10);
      const pId = docKey.substring(11);
      ['shim', 'lunch'].forEach(type => {
        if (res[type]) {
          const baseData = { date, type, pId, ...res[type], rowId: `${date}__${pId}__${type}` };
          const completedUsers = res[type].completedUsers || [];
          
          let displayOwners = [];
          let isCompleted = false;
          
          if (res[type].isTeamBooking && res[type].teamMemberIds) {
            displayOwners = res[type].teamMemberIds;
            isCompleted = completedUsers.length > 0;
          } else {
            displayOwners = [res[type].studentId];
            isCompleted = completedUsers.includes(res[type].studentId);
          }
          
          list.push({
            ...baseData,
            displayOwners,
            isCompleted
          });
        }
      });
    });
    return list.sort((a, b) => b.date.localeCompare(a.date));
  }, [reservations]);

  const filteredReservationsAdmin = useMemo(() => {
    let result = adminGroupedReservations;
    // 학번의 두 번째 자리[1]가 반 정보임
    if (resClassFilter !== 'all') result = result.filter(r => r.displayOwners.some(id => id[1] === resClassFilter));
    if (adminSearchQuery.trim()) result = result.filter(r => r.displayOwners.some(id => id.includes(adminSearchQuery.trim())));
    return result;
  }, [adminGroupedReservations, resClassFilter, adminSearchQuery]);

  const myReservations = useMemo(() => allReservationsFlattened.filter(r => r.actualOwner === userData?.studentId), [allReservationsFlattened, userData]);
  const studentHistory = useMemo(() => !selectedStudentId ? [] : allReservationsFlattened.filter(r => r.actualOwner === selectedStudentId), [allReservationsFlattened, selectedStudentId]);
  const targetStudentInfo = useMemo(() => allStudents.find(s => s.studentId === selectedStudentId), [allStudents, selectedStudentId]);
  
  const studentMonthlyStats = useMemo(() => {
    const stats = {}; 
    for(let m = 3; m <= 12; m++) {
      stats[`2026-${m.toString().padStart(2, '0')}`] = { applied: 0, completed: 0 };
    }
    studentHistory.forEach(h => { 
      const m = h.date.substring(0, 7); 
      if (stats[m] !== undefined) {
        stats[m].applied++;
        if (h.isCompleted) stats[m].completed++;
      }
    });
    return stats;
  }, [studentHistory]);

  const calendarDays = useMemo(() => {
    const year = currentDate.getFullYear(); const month = currentDate.getMonth();
    const days = []; const total = new Date(year, month + 1, 0).getDate(); const start = new Date(year, month, 1).getDay();
    for (let i = 0; i < start; i++) days.push(null);
    for (let i = 1; i <= total; i++) days.push(new Date(year, month, i));
    return days;
  }, [currentDate]);

  const getDateStatus = (day) => {
    if (!day) return { disabled: true };
    const dateStr = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const isPast = day < today; const isWeekend = day.getDay() === 0 || day.getDay() === 6;
    const isSummerVacation = day >= new Date(2026, 6, 27) && day <= new Date(2026, 7, 20);
    const isHoliday = !!HOLIDAYS_2026[dateStr] || isSummerVacation;
    return { dateStr, isPast, isWeekend, isHoliday, holidayName: HOLIDAYS_2026[dateStr] || (isSummerVacation ? '여름방학' : null), disabled: (isPast || isWeekend || isHoliday) && userData?.role !== 'admin' };
  };

  const changeMonth = (offset) => {
    const newD = new Date(currentDate.getFullYear(), currentDate.getMonth() + offset, 1);
    if (newD.getFullYear() === 2026 && newD.getMonth() >= 2 && newD.getMonth() <= 11) setCurrentDate(newD);
    else showMessage('2026년 3월~12월만 가능');
  };

  const filteredStudents = useMemo(() => {
    let result = classFilter === 'all' ? allStudents : allStudents.filter(s => s.studentId[1] === classFilter);
    if (memberSearchQuery.trim()) {
      result = result.filter(s => s.studentId.includes(memberSearchQuery.trim()));
    }
    return result;
  }, [allStudents, classFilter, memberSearchQuery]);

  if (loading) return (
    <div className="flex flex-col h-screen items-center justify-center bg-slate-50 gap-4 p-4">
      <RefreshCw className="animate-spin text-blue-600" size={32} />
      <p className="font-bold text-slate-500">서버 연결 중...</p>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans pb-10">
      {/* Toast Messages */}
      {message.text && (
        <div className={`fixed top-4 right-4 z-[950] p-4 rounded-xl shadow-2xl flex items-center gap-2 animate-in fade-in slide-in-from-top-4 ${message.type === 'error' ? 'bg-red-600 text-white' : 'bg-blue-600 text-white'}`}>
          {message.type === 'error' ? <AlertCircle size={20} /> : <CheckCircle size={20} />}
          <span className="font-bold">{message.text}</span>
        </div>
      )}

      {/* Global Confirm Modal */}
      {confirmAction && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[1000] flex items-center justify-center p-4">
          <div className="bg-white rounded-[3rem] p-8 w-full max-w-sm shadow-2xl animate-in zoom-in duration-200 border-2 border-slate-100 text-center">
            <AlertCircle className="text-red-500 w-16 h-16 mx-auto mb-4" />
            <h3 className="text-xl font-black text-slate-800 mb-2">확인 필요</h3>
            <p className="text-sm text-slate-500 mb-8 font-bold leading-relaxed whitespace-pre-line">{confirmAction.message}</p>
            <div className="flex gap-2">
              <button onClick={() => setConfirmAction(null)} className="flex-1 py-4 bg-slate-100 text-slate-500 font-black rounded-2xl hover:bg-slate-200 transition-all">취소</button>
              <button onClick={async () => { await confirmAction.onConfirm(); setConfirmAction(null); }} className="flex-1 py-4 bg-red-600 text-white font-black rounded-2xl shadow-lg hover:bg-red-700 transition-all">확인 및 실행</button>
            </div>
          </div>
        </div>
      )}

      {/* Auth Screens */}
      {['login', 'signup', 'reset_password'].includes(view) && (
        <div className="max-w-md mx-auto pt-20 px-6 animate-in fade-in duration-500">
          <div className="bg-white p-8 rounded-[2.5rem] shadow-xl border border-slate-100 relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-2 bg-blue-600"></div>
            <div className="text-center mb-8">
              <div className="bg-blue-600 w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-blue-200">
                {view === 'reset_password' ? <ShieldAlert className="text-white" size={32} /> : <CalendarIcon className="text-white" size={32} />}
              </div>
              <h1 className="text-xl font-black text-slate-800 tracking-tight leading-tight">2026 홍성초<br/>{view === 'reset_password' ? '비밀번호 재설정' : '봉사활동 관리 시스템'}</h1>
            </div>
            {view === 'login' && (
              <form onSubmit={handleLogin} className="space-y-4">
                <input type="text" placeholder="학번" value={studentId} onChange={e => setStudentId(e.target.value)} className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none focus:ring-2 focus:ring-blue-500 font-bold" />
                <input type="password" placeholder="비밀번호" value={password} onChange={e => setPassword(e.target.value)} className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none focus:ring-2 focus:ring-blue-500 font-bold" />
                <button type="submit" className="w-full bg-blue-600 text-white font-black py-4 rounded-2xl shadow-lg hover:bg-blue-700 transition-all active:scale-95">입장하기</button>
                <button type="button" onClick={() => { setView('signup'); setStudentId(''); setPassword(''); }} className="w-full text-sm font-bold text-slate-400 mt-4 text-center block">회원가입 하기</button>
              </form>
            )}
            {view === 'signup' && (
              <form onSubmit={handleSignUp} className="space-y-4">
                <div className="bg-blue-50 p-5 rounded-2xl text-[13px] text-blue-800 border border-blue-100 font-bold leading-relaxed">
                  <p className="font-black text-blue-600 mb-1 underline">학번 구성 안내(총 4자리)</p>
                  <p>학년 + 반 + 번호 2자리</p>
                  <p className="opacity-80 mt-2 italic">예: 6학년 1반 5번 -&gt; 6105(번호 05)</p>
                  <p className="opacity-80 italic">예: 6학년 1반 23번 -&gt; 6123</p>
                </div>
                <input type="text" placeholder="학번 (4자리)" maxLength={4} value={studentId} onChange={e => setStudentId(e.target.value)} className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none focus:ring-2 focus:ring-indigo-500 font-bold" />
                <input type="password" placeholder="비밀번호 (4자리)" maxLength={4} value={password} onChange={e => setPassword(e.target.value)} className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none focus:ring-2 focus:ring-indigo-500 font-bold" />
                <button type="submit" className="w-full bg-indigo-600 text-white font-black py-4 rounded-2xl shadow-lg hover:bg-indigo-700 transition-all">가입 완료</button>
                <button type="button" onClick={() => setView('login')} className="w-full py-4 text-slate-400 font-bold text-sm text-center block">로그인으로 돌아가기</button>
              </form>
            )}
            {view === 'reset_password' && (
              <form onSubmit={handlePasswordReset} className="space-y-4">
                <div className="bg-amber-50 p-5 rounded-2xl text-[13px] text-amber-800 border border-amber-100 font-bold leading-relaxed"><p>보안을 위해 비밀번호를 재설정해주세요.</p></div>
                <input type="password" placeholder="새 비밀번호 (숫자 4자리)" maxLength={4} value={newPassword} onChange={e => setNewPassword(e.target.value)} className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none focus:ring-2 focus:ring-blue-500 font-bold" />
                <button type="submit" className="w-full bg-blue-600 text-white font-black py-4 rounded-2xl shadow-lg hover:bg-blue-700 transition-all">변경 완료</button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Main Student UI */}
      {view === 'selection' && (
        <div className="max-w-5xl mx-auto px-4 pt-8 animate-in fade-in duration-500">
          
          {teamInvites.map(invite => (
            <div key={invite.id} className="mb-4 bg-indigo-600 text-white p-4 rounded-2xl shadow-lg flex items-center justify-between animate-in slide-in-from-top-4">
              <div className="flex items-center gap-3"><Handshake size={20}/><p className="font-bold text-sm">{invite.leaderId} 학생으로부터 팀 초대장이 도착했습니다!</p></div>
              <div className="flex gap-2">
                <button onClick={() => handleDeclineInvite(invite.id)} className="px-4 py-1.5 bg-white/20 hover:bg-white/30 rounded-lg text-xs font-black transition-all">거절</button>
                <button onClick={() => handleAcceptInvite(invite.id)} className="px-4 py-1.5 bg-white text-indigo-600 rounded-lg text-xs font-black hover:bg-indigo-50 transition-all">수락하기</button>
              </div>
            </div>
          ))}

          <header className="flex justify-between items-center mb-8 bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
            <div><h1 className="text-xl font-black text-slate-800 tracking-tight">안녕하세요, {userData?.studentId}님!</h1><p className="text-slate-400 text-sm font-medium">활동 장소를 선택해주세요.</p></div>
            <div className="flex items-center gap-3"><div className="flex flex-col items-end mr-2"><span className="text-[10px] text-slate-400 font-bold uppercase">나의 점수</span><span className="text-lg font-black text-blue-600">{userData?.volunteerScore || 0}점</span></div><button onClick={() => { setView('login'); setUserData(null); }} className="p-3 rounded-2xl bg-slate-50 text-slate-400 hover:text-red-500 transition-all"><LogOut size={20}/></button></div>
          </header>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-1 space-y-6">
              
              {/* My Reservations Section */}
              <section className="bg-blue-600 rounded-[2.5rem] p-8 text-white shadow-xl">
                <h3 className="text-lg font-black mb-6 flex items-center gap-2"><ClipboardList size={22}/> 나의 실적</h3>
                {myReservations.length === 0 ? <div className="bg-white/10 rounded-2xl p-6 text-center text-blue-100 text-sm">기록이 없습니다.</div> : (
                  <div className="space-y-3 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
                    {myReservations.map((res, i) => {
                      const isTeamLeader = !res.isTeamBooking || res.studentId === userData.studentId;
                      const isTeamMember = res.isTeamBooking && res.studentId !== userData.studentId;

                      return (
                        <div key={i} className="bg-white/20 backdrop-blur-md rounded-2xl p-4 border border-white/20">
                          <div className="flex justify-between items-start mb-1">
                            <p className="font-black text-sm">{res.date}</p>
                            <span className={`text-[10px] bg-white px-2 py-0.5 rounded-full font-black uppercase ${res.type === 'shim' ? 'text-pink-500' : 'text-blue-500'}`}>
                              {res.type === 'shim' ? '쉼' : '점심'}
                            </span>
                          </div>
                          <p className="text-xs font-bold opacity-80 truncate">{res.programTitle}</p>
                          {res.isTeamBooking && <p className="text-[9px] mt-1 font-black text-indigo-200 flex items-center gap-1"><Users size={10}/> 팀 활동</p>}
                          
                          <div className="flex gap-2 mt-3">
                            <button 
                              onClick={() => toggleCompletion(res.date, res.type, res.pId)} 
                              disabled={isTeamMember}
                              className={`flex-1 py-2 rounded-xl text-[11px] font-black transition-all ${res.isCompleted ? 'bg-green-400 text-white shadow-md' : (isTeamMember ? 'bg-white/10 text-white/50 cursor-not-allowed' : 'bg-white/20 hover:bg-white/30 text-white')}`}
                            >
                              <span className="flex items-center justify-center gap-1">
                                {res.isCompleted && <CheckSquare size={12} />}
                                {res.isCompleted ? '실천 완료!' : (isTeamMember ? '리더 확인 대기' : '실천 확인')}
                              </span>
                            </button>
                            
                            {!res.isCompleted && isTeamLeader && (
                              <button onClick={() => toggleReservation(res.date, res.type, res.pId)} className="flex-1 py-2 bg-red-400/80 hover:bg-red-500/80 rounded-xl text-[11px] font-black text-white transition-all">취소</button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Team Management Section */}
              <section className="bg-white rounded-[2.5rem] p-8 border border-slate-100 shadow-sm">
                <div className="flex justify-between items-center mb-6"><h3 className="text-lg font-black flex items-center gap-2 text-slate-800"><Users size={22} className="text-indigo-600"/> 팀 관리</h3>{myTeam && <span className="text-[10px] bg-slate-100 text-slate-500 px-2 py-1 rounded-full font-black">{1 + (myTeam.memberIds?.length || 0)} / 3</span>}</div>
                {!myTeam ? <button onClick={handleCreateTeam} className="w-full py-4 bg-indigo-50 text-indigo-600 rounded-2xl font-black text-sm hover:bg-indigo-100 flex items-center justify-center gap-2 transition-all"><PlusCircle size={18}/> 팀 만들기</button> : (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 p-2 bg-slate-50 rounded-xl border border-slate-100"><div className="w-6 h-6 bg-indigo-600 rounded-lg flex items-center justify-center text-[10px] text-white font-black"><Crown size={12}/></div><span className="text-sm font-black text-slate-700">{myTeam.leaderId} (리더)</span></div>
                      {myTeam.memberIds?.map(mid => (<div key={mid} className="flex items-center gap-2 p-2 bg-white rounded-xl border border-slate-100"><div className="w-6 h-6 bg-slate-200 rounded-lg flex items-center justify-center text-[10px] text-slate-500 font-black">M</div><span className="text-sm font-bold text-slate-600">{mid}</span></div>))}
                      {myTeam.pendingInvites?.map(pid => (<div key={pid} className="flex items-center gap-2 p-2 bg-slate-50 border border-dashed rounded-xl"><span className="text-xs text-slate-400 font-bold italic">{pid} (초대중...)</span></div>))}
                    </div>
                    {myTeam.status === 'active' ? (
                      <>
                        {myTeam.leaderId === userData.studentId && (
                          <div className="pt-2 border-t border-slate-50 mt-4">
                            <p className="text-[10px] font-black text-slate-400 mb-2 uppercase tracking-tighter">팀원 초대 (최대 3인)</p>
                            <div className="flex gap-1"><input type="text" value={searchId} onChange={e => setSearchId(e.target.value)} placeholder="학번" className="flex-1 px-3 py-2 rounded-xl bg-slate-50 text-xs font-black border-none focus:ring-1 focus:ring-indigo-200" /><button onClick={handleInviteMember} className="bg-indigo-600 text-white p-2 rounded-xl hover:bg-indigo-700 transition-colors"><PlusCircle size={18}/></button></div>
                          </div>
                        )}
                        <div className="grid grid-cols-2 gap-2 mt-4">
                          {myTeam.leaderId === userData.studentId && (
                            <button onClick={handleCancelTeamMaking} className="py-2.5 text-xs font-black text-slate-400 border border-slate-200 rounded-xl hover:bg-slate-50 flex items-center justify-center gap-2 transition-all"><Undo2 size={14}/> 취소하기</button>
                          )}
                          <button onClick={handleRequestDissolution} className={`py-2.5 text-xs font-black text-red-500 border border-red-100 rounded-xl hover:bg-red-50 flex items-center justify-center gap-2 transition-all ${myTeam.leaderId !== userData.studentId ? 'col-span-2' : ''}`}><UserMinus size={14}/> 팀 해체</button>
                        </div>
                      </>
                    ) : (
                      <div className="bg-amber-50 p-4 rounded-2xl border border-amber-100 space-y-3">
                         <p className="text-xs font-black text-amber-700 text-center leading-tight">팀 해체 합의 중</p>
                         <div className="flex gap-2">
                            <button onClick={() => handleVoteDissolution(false)} className="flex-1 py-2 bg-white text-slate-400 rounded-xl text-xs font-black transition-all hover:bg-slate-100">거절</button>
                            <button disabled={myTeam.dissolutionVotes[userData.studentId]} onClick={() => handleVoteDissolution(true)} className={`flex-1 py-2 rounded-xl text-xs font-black transition-all ${myTeam.dissolutionVotes[userData.studentId] ? 'bg-green-100 text-green-600' : 'bg-green-600 text-white'}`}>{myTeam.dissolutionVotes[userData.studentId] ? '동의됨' : '동의'}</button>
                         </div>
                      </div>
                    )}
                  </div>
                )}
              </section>
            </div>
            <div className="lg:col-span-2 space-y-6">
              <h3 className="text-xl font-black text-slate-800 flex items-center gap-2"><MapPin className="text-blue-600" /> 신청 가능 봉사활동</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {displayPrograms.map((item) => (
                  <button key={item.id} onClick={() => { setSelectedProgram(item); setView('calendar'); }} className="group bg-white p-6 rounded-[2.5rem] border border-slate-100 shadow-sm hover:border-blue-500 text-left flex items-center justify-between transition-all">
                    <div><h4 className="font-black text-slate-800 group-hover:text-blue-600">{item.title}</h4><p className="text-xs text-slate-400 mt-1">날짜 선택하기</p></div><ChevronRightCircle className="text-slate-200 group-hover:text-blue-600 transition-all" size={28} />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Calendar View */}
      {view === 'calendar' && (
        <div className="max-w-5xl mx-auto px-4 pt-8 animate-in slide-in-from-right-8">
          <header className="flex items-center gap-4 mb-8"><button onClick={() => setView('selection')} className="p-3 rounded-2xl bg-white border border-slate-200 text-slate-400 hover:text-blue-600 shadow-sm transition-all"><ArrowLeft size={24}/></button><div><h1 className="text-2xl font-black text-slate-800 tracking-tight">{selectedProgram?.title}</h1><p className="text-slate-400 text-sm font-bold flex items-center gap-1"><CalendarIcon size={14}/> 희망 날짜 선택</p></div></header>
          <div className="mb-6 bg-blue-50 border border-blue-100 p-4 rounded-2xl flex items-start gap-3 shadow-sm"><Info className="text-blue-600 shrink-0 mt-0.5" size={18} /><p className="text-xs font-bold text-blue-800 leading-relaxed">* 안내: 주말, 공휴일, 여름방학(7/27~8/20), 지난 날짜 신청 불가 {myTeam && <><br/>* <span className="text-indigo-600 font-black">팀 알림</span>: 팀 리더만 신청 가능 (전원 실적 반영)</>}</p></div>
          <div className="bg-white rounded-[2.5rem] shadow-xl border border-slate-100 overflow-hidden">
            <div className="p-6 bg-slate-50 border-b flex justify-between items-center"><h2 className="text-lg font-black text-slate-700">{currentDate.getFullYear()}년 {currentDate.getMonth() + 1}월</h2><div className="flex gap-1"><button onClick={() => changeMonth(-1)} className="p-2 rounded-xl bg-white border border-slate-200 text-slate-400 hover:text-blue-600 transition-colors"><ChevronLeft size={20}/></button><button onClick={() => changeMonth(1)} className="p-2 rounded-xl bg-white border border-slate-200 text-slate-400 hover:text-blue-600 transition-colors"><ChevronRight size={20}/></button></div></div>
            <div className="p-4 sm:p-6 grid grid-cols-7 gap-2">
              {['일', '월', '화', '수', '목', '금', '토'].map(d => (<div key={d} className="text-center text-xs font-black pb-2 text-slate-300">{d}</div>))}
              {calendarDays.map((day, idx) => {
                if (!day) return <div key={`empty-${idx}`} className="aspect-square bg-slate-50/30 rounded-2xl"></div>;
                const { dateStr, disabled, holidayName, isPast, isHoliday } = getDateStatus(day);
                const docId = `${dateStr}_${selectedProgram?.id}`; const res = reservations[docId] || {};
                const shimIds = res.shim?.isTeamBooking ? res.shim.teamMemberIds?.join(', ') : (res.shim?.studentId || '');
                const lunchIds = res.lunch?.isTeamBooking ? res.lunch.teamMemberIds?.join(', ') : (res.lunch?.studentId || '');
                return (
                  <button key={dateStr} disabled={disabled} onClick={() => setSelectedDate(day)} className={`aspect-square sm:aspect-video relative rounded-2xl border transition-all flex flex-col group ${disabled ? 'bg-slate-100 opacity-60' : 'hover:border-blue-200 shadow-sm'} ${new Date().toDateString() === day.toDateString() ? 'border-blue-500 ring-2 ring-blue-50' : 'border-slate-100'}`}>
                    <div className={`absolute top-1 left-2 text-[10px] font-black ${isHoliday || day.getDay() === 0 ? 'text-red-500' : day.getDay() === 6 ? 'text-blue-500' : 'text-slate-500'}`}>{day.getDate()}{holidayName && <span className="ml-1 text-[7px] block leading-none">{holidayName}</span>}</div>
                    {!disabled ? (
                      <div className="flex flex-col h-full pt-5">
                        <div className={`flex-1 flex flex-col justify-center px-1 border-b border-slate-50 ${res.shim ? 'bg-pink-50/50' : ''}`}><span className="text-[7px] sm:text-[8px] font-bold line-clamp-1">{shimIds}</span>{res.shim && <span className="text-[6px] text-pink-500 font-black">쉼</span>}</div>
                        <div className={`flex-1 flex flex-col justify-center px-1 ${res.lunch ? 'bg-blue-50/50' : ''}`}><span className="text-[7px] sm:text-[8px] font-bold line-clamp-1">{lunchIds}</span>{res.lunch && <span className="text-[6px] text-blue-500 font-black">점심</span>}</div>
                      </div>
                    ) : (<div className="flex-1 flex items-center justify-center text-[8px] font-black text-slate-400">{isPast ? '종료' : '불가'}</div>)}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Admin Home View */}
      {view === 'admin_home' && (
        <div className="max-w-5xl mx-auto px-4 pt-8 animate-in fade-in">
          <header className="flex justify-between items-center mb-6 bg-slate-800 p-6 rounded-3xl shadow-lg text-white"><h1 className="text-xl font-black flex items-center gap-2"><Settings size={22}/> 관리자 페이지</h1><button onClick={() => { setView('login'); setUserData(null); }} className="p-3 rounded-2xl bg-white/10 hover:bg-white/20 transition-all"><LogOut size={20}/></button></header>
          <div className="flex flex-wrap gap-2 mb-6">
            {['reservations', 'members', 'programs'].map(tab => (
              <button key={tab} onClick={() => setAdminTab(tab)} className={`relative px-5 py-3 rounded-2xl font-black text-sm transition-all ${adminTab === tab ? 'bg-blue-600 text-white shadow-md' : 'bg-white text-slate-400 border'}`}>
                {tab === 'reservations' ? '예약 명단' : tab === 'members' ? '회원 관리' : '활동 관리'}
              </button>
            ))}
          </div>

          {adminTab === 'reservations' && (
            <div className="space-y-6">
              <div className="flex flex-col md:flex-row gap-4 items-center justify-between bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
                <div className="flex flex-wrap gap-2 items-center">
                  {['all', '1', '2', '3', '4', '5'].map(c => (<button key={c} onClick={() => setResClassFilter(c)} className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${resClassFilter === c ? 'bg-blue-600 text-white' : 'bg-slate-50 text-slate-500'}`}>{c==='all'?'전체':`${c}반`}</button>))}
                  
                  {selectedResRows.length > 0 && (
                    <button onClick={handleAdminMassDelete} className="ml-4 flex items-center gap-2 bg-red-600 text-white px-4 py-2 rounded-xl text-xs font-black shadow-lg animate-in zoom-in hover:bg-red-700 transition-all">
                      <Trash2 size={14}/> {selectedResRows.length}개 삭제
                    </button>
                  )}
                </div>
                <div className="relative w-full md:w-64"><input type="text" placeholder="학번 검색" value={adminSearchQuery} onChange={e => setAdminSearchQuery(e.target.value)} className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-50 border-none focus:ring-1 focus:ring-blue-500 font-bold text-sm shadow-inner" /><Search className="absolute left-3 top-2.5 text-slate-400" size={18} /></div>
              </div>
              <div className="bg-white rounded-[2.5rem] shadow-xl border overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="bg-slate-50 text-slate-400 text-[10px] font-black border-b uppercase">
                        <th className="px-6 py-4 w-10">
                          <input type="checkbox" checked={filteredReservationsAdmin.length > 0 && selectedResRows.length === filteredReservationsAdmin.length} onChange={() => setSelectedResRows(selectedResRows.length === filteredReservationsAdmin.length ? [] : filteredReservationsAdmin.map(r => r.rowId))} className="w-4 h-4 rounded border-slate-300 cursor-pointer" />
                        </th>
                        <th className="px-6 py-4">날짜</th><th className="px-6 py-4">타임</th><th className="px-6 py-4">활동</th><th className="px-6 py-4">학번</th><th className="px-6 py-4 text-right">관리</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredReservationsAdmin.map(r => (
                        <tr key={r.rowId} className={`hover:bg-slate-50 transition-colors ${selectedResRows.includes(r.rowId) ? 'bg-blue-50/50' : ''}`}>
                          <td className="px-6 py-4">
                            <input type="checkbox" checked={selectedResRows.includes(r.rowId)} onChange={() => setSelectedResRows(prev => prev.includes(r.rowId) ? prev.filter(id => id !== r.rowId) : [...prev, r.rowId])} className="w-4 h-4 rounded border-slate-300 text-blue-600 cursor-pointer" />
                          </td>
                          <td className="px-6 py-4 font-bold">{r.date}</td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-1">
                              <span className={`font-black text-[10px] px-2 py-0.5 rounded ${r.type === 'shim' ? 'bg-pink-100 text-pink-600' : 'bg-blue-100 text-blue-600'}`}>{r.type === 'shim' ? '쉼' : '점심'}</span>
                              {r.isCompleted && <span className="bg-green-100 text-green-700 text-[9px] px-1.5 py-0.5 rounded-full font-black">실천완료</span>}
                            </div>
                          </td>
                          <td className="px-6 py-4 text-slate-500 font-bold truncate max-w-[150px]">{r.programTitle}</td>
                          <td className="px-6 py-4">
                            {r.displayOwners.map((ownerId, idx) => (
                              <React.Fragment key={ownerId}>
                                <button onClick={() => { setSelectedStudentId(ownerId); setStudentDetailTab('overall'); }} className="font-black text-blue-700 hover:underline">{ownerId}</button>
                                {idx < r.displayOwners.length - 1 && <span className="text-slate-400">, </span>}
                              </React.Fragment>
                            ))}
                          </td>
                          <td className="px-6 py-4 text-right">
                            <button onClick={() => toggleReservation(r.date, r.type, r.pId)} className="text-red-500 p-2 hover:bg-red-50 rounded-lg transition-all active:scale-95">
                              <X size={16}/>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {filteredReservationsAdmin.length === 0 && <div className="p-20 text-center text-slate-300 font-black">신청 내역이 없습니다.</div>}
                </div>
              </div>
            </div>
          )}

          {adminTab === 'members' && (
            <div className="space-y-6">
              <div className="bg-white p-4 rounded-3xl border border-slate-100 flex flex-col md:flex-row gap-4 justify-between items-center">
                <div className="flex gap-2 items-center w-full md:w-auto overflow-x-auto pb-2 md:pb-0">
                  <span className="text-xs font-black text-slate-400 mr-2 shrink-0">반별:</span>
                  {['all', '1', '2', '3', '4', '5'].map(c => (<button key={c} onClick={() => setClassFilter(c)} className={`shrink-0 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${classFilter === c ? 'bg-blue-600 text-white' : 'bg-slate-50 text-slate-500'}`}>{c==='all'?'전체':`${c}반`}</button>))}
                </div>
                <div className="flex flex-wrap gap-2 w-full md:w-auto">
                  <div className="relative flex-1 md:w-48">
                    <input type="text" placeholder="학번 검색" value={memberSearchQuery} onChange={e => setMemberSearchQuery(e.target.value)} className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 border-none focus:ring-1 focus:ring-blue-500 font-bold text-xs shadow-inner h-full" />
                    <Search className="absolute left-3 top-3 text-slate-400" size={14} />
                  </div>
                  <button onClick={exportMembersToCSV} className="bg-green-600 text-white px-4 py-2.5 rounded-xl text-xs font-black flex items-center gap-2 hover:bg-green-700 active:scale-95 transition-all shadow-md shrink-0">
                    <Download size={14}/> 엑셀 다운로드
                  </button>
                  <button onClick={handleAdminMassDeleteUsers} className="bg-red-600 text-white px-4 py-2.5 rounded-xl text-xs font-black flex items-center gap-2 hover:bg-red-700 active:scale-95 transition-all shadow-md shrink-0">
                    <Trash2 size={14}/> {selectedMemberRows.length > 0 ? `${selectedMemberRows.length}명 삭제` : '삭제'}
                  </button>
                </div>
              </div>
              <div className="bg-white rounded-[2.5rem] shadow-xl border overflow-hidden">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="bg-slate-50 text-slate-400 text-[10px] border-b">
                      <th className="px-6 py-4 w-10">
                        <input type="checkbox" checked={filteredStudents.length > 0 && selectedMemberRows.length === filteredStudents.length} onChange={() => setSelectedMemberRows(selectedMemberRows.length === filteredStudents.length ? [] : filteredStudents.map(s => s.id))} className="w-4 h-4 rounded border-slate-300 cursor-pointer" />
                      </th>
                      <th className="px-6 py-4">학번</th>
                      <th className="px-6 py-4">반</th>
                      <th className="px-6 py-4">점수</th>
                      <th className="px-6 py-4 text-right">관리</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredStudents.map(s => (
                      <tr key={s.id} className={`hover:bg-slate-50 transition-colors ${selectedMemberRows.includes(s.id) ? 'bg-blue-50/50' : ''}`}>
                        <td className="px-6 py-4">
                          <input type="checkbox" checked={selectedMemberRows.includes(s.id)} onChange={() => setSelectedMemberRows(prev => prev.includes(s.id) ? prev.filter(id => id !== s.id) : [...prev, s.id])} className="w-4 h-4 rounded border-slate-300 text-blue-600 cursor-pointer" />
                        </td>
                        <td className="px-6 py-4 font-black"><button onClick={() => { setSelectedStudentId(s.studentId); setStudentDetailTab('overall'); }} className="font-black text-blue-700 hover:underline">{s.studentId}</button></td>
                        <td className="px-6 py-4 font-bold text-blue-600">{s.studentId[1]}반</td>
                        <td className="px-6 py-4 font-black text-lg text-slate-700">{s.volunteerScore || 0}점</td>
                        <td className="px-6 py-4 text-right"><button onClick={() => adminResetStudentPassword(s.studentId)} className="text-amber-600 font-black text-[10px] uppercase border border-amber-100 px-2 py-1 rounded hover:bg-amber-50 transition-all active:scale-95">비밀번호 초기화</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {adminTab === 'programs' && (
            <div className="bg-white rounded-[2.5rem] shadow-xl border p-6 space-y-4">
              <div className="flex justify-between items-center mb-4"><h3 className="font-black flex items-center gap-2"><ListChecks className="text-blue-600"/> 활동 리스트</h3>
              <div className="flex gap-2">
                <button onClick={seedDefaultPrograms} className="bg-slate-800 text-white px-3 py-1.5 rounded-lg text-xs font-black shadow-sm transition-all hover:bg-slate-700">기본 항목 추가</button>
                <button onClick={() => setProgramAction({type: 'ADD', payload: {title: ''}})} className="bg-blue-600 text-white px-3 py-1.5 rounded-lg text-xs font-black shadow-sm transition-all hover:bg-blue-700 active:scale-95"><PlusCircle size={14}/> 추가</button>
              </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">{displayPrograms.map(p => (<div key={p.id} className="flex justify-between items-center p-4 bg-slate-50 rounded-2xl border shadow-sm transition-all hover:shadow-md"><span className="font-black text-slate-700">{p.title}</span><div className="flex gap-1"><button onClick={() => setProgramAction({type: 'EDIT', payload: p})} className="p-2 text-blue-600 hover:bg-blue-100 rounded-lg transition-colors"><Edit size={16}/></button><button onClick={() => setProgramAction({type: 'DELETE', payload: p})} className="p-2 text-red-600 hover:bg-red-100 rounded-lg transition-colors"><Trash2 size={16}/></button></div></div>))}</div>
            </div>
          )}
        </div>
      )}

      {/* Detail Modal */}
      {selectedStudentId && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[900] flex items-center justify-center p-4">
          <div className="bg-white rounded-[3rem] p-8 w-full max-w-xl shadow-2xl animate-in slide-in-from-bottom-12 duration-300">
            <div className="flex justify-between items-start mb-6"><div><h3 className="text-2xl font-black text-slate-800">{selectedStudentId} 학생 정보</h3></div><button onClick={() => setSelectedStudentId(null)} className="p-2 rounded-full bg-slate-100 text-slate-400 hover:text-slate-800 transition-colors"><X/></button></div>
            <div className="flex gap-2 mb-6 bg-slate-50 p-1.5 rounded-2xl">
              {[ 
                { id: 'overall', label: '전체실적', icon: ListChecks }, 
                { id: 'monthly', label: '월별실적', icon: TrendingUp }, 
                { id: 'points', label: '점수부여', icon: Award } 
              ].map((tab) => {
                const TabIcon = tab.icon;
                return (
                  <button key={tab.id} onClick={() => setStudentDetailTab(tab.id)} className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-black transition-all ${studentDetailTab === tab.id ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-400'}`}>
                    <TabIcon size={14}/> {tab.label}
                  </button>
                );
              })}
            </div>
            <div className="min-h-[300px] max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
              {studentDetailTab === 'overall' && (
                <div className="space-y-3">
                  {studentHistory.length === 0 ? <div className="text-center py-12 text-slate-400 font-bold">기록 없음</div> : studentHistory.map((h, i) => (
                    <div key={i} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100 shadow-sm">
                      <div><p className="text-[10px] font-black text-slate-400 mb-1">{h.date}</p><p className="font-black text-slate-700 text-sm">{h.programTitle}</p></div>
                      <div className="flex gap-1 items-center">
                        <span className={`px-3 py-1 rounded-full text-[10px] font-black ${h.type === 'shim' ? 'bg-pink-100 text-pink-600' : 'bg-blue-100 text-blue-600'}`}>{h.type === 'shim' ? '쉼' : '점심'}</span>
                        {h.isCompleted && <span className="px-2 py-1 rounded-full text-[10px] font-black bg-green-100 text-green-700">실천 완료</span>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {studentDetailTab === 'monthly' && (
                <div className="grid grid-cols-2 gap-3">
                  {Object.entries(studentMonthlyStats).map(([month, counts]) => (
                    <div key={month} className="p-4 bg-white rounded-2xl border flex flex-col items-center justify-center shadow-sm">
                      <p className="text-[10px] font-black text-slate-400 mb-2">{month.split('-')[1]}월 실적</p>
                      <div className="flex w-full justify-around text-center mt-1">
                        <div>
                           <p className="text-[9px] font-bold text-slate-400 mb-1">신청</p>
                           <p className="text-lg font-black text-slate-800">{counts.applied}<span className="text-[9px] ml-0.5">건</span></p>
                        </div>
                        <div className="w-px bg-slate-100 mx-2"></div>
                        <div>
                           <p className="text-[9px] font-bold text-slate-400 mb-1">실천</p>
                           <p className="text-lg font-black text-green-600">{counts.completed}<span className="text-[9px] ml-0.5">건</span></p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {studentDetailTab === 'points' && (
                <div className="p-2 space-y-8 text-center">
                  <div className="bg-blue-50/50 p-6 rounded-3xl border border-blue-100"><p className="text-sm font-bold text-slate-400 mb-2">현재 보유 점수</p><p className="text-4xl font-black text-blue-600">{targetStudentInfo?.volunteerScore || 0}점</p></div>
                  <div className="flex gap-2"><input type="number" value={pointInput} onChange={e => setPointInput(e.target.value)} className="flex-1 px-5 py-4 rounded-2xl bg-slate-50 border-none focus:ring-2 focus:ring-blue-500 font-black text-center text-lg shadow-inner" placeholder="0" /><button onClick={handleGrantPoints} className="bg-blue-600 text-white px-8 py-4 rounded-2xl font-black shadow-lg hover:bg-blue-700 active:scale-95 transition-all">반영</button></div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Reservation Modal (Pink/Blue Buttons) */}
      {selectedDate && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[850] flex items-center justify-center p-4">
          <div className="bg-white rounded-[3rem] p-8 w-full max-sm shadow-2xl animate-in zoom-in duration-200 border border-slate-100">
            <div className="flex justify-between items-start mb-6"><div><p className="text-blue-600 text-[10px] font-black uppercase tracking-widest mb-1">{selectedProgram?.title}</p><h3 className="text-2xl font-black text-slate-800">{selectedDate.getMonth() + 1}월 {selectedDate.getDate()}일</h3></div><button onClick={() => setSelectedDate(null)} className="p-2 rounded-full bg-slate-100 text-slate-400 hover:text-slate-800 transition-colors"><X/></button></div>
            <div className="space-y-4">
              {['shim', 'lunch'].map(type => {
                const dateStr = `${selectedDate.getFullYear()}-${String(selectedDate.getMonth() + 1).padStart(2, '0')}-${String(selectedDate.getDate()).padStart(2, '0')}`;
                const docId = `${dateStr}_${selectedProgram?.id}`; const res = reservations[docId] || {}; const slot = res[type];
                const isMine = slot?.studentId === userData.studentId || slot?.teamMemberIds?.includes(userData.studentId);
                const isTaken = !!slot; const isMemberOnly = myTeam && myTeam.status === 'active' && myTeam.leaderId !== userData.studentId;
                const activeColor = type === 'shim' ? 'bg-pink-500 hover:bg-pink-600 shadow-pink-100' : 'bg-blue-500 hover:bg-blue-600 shadow-blue-100';
                return (
                  <div key={type} className={`p-5 rounded-3xl border-2 transition-all ${isMine ? 'border-blue-500 bg-blue-50/50' : isTaken ? 'border-slate-100 bg-slate-50' : 'border-slate-100 hover:border-blue-200'}`}>
                    <div className="flex justify-between items-center mb-2"><h4 className={`font-black ${type === 'shim' ? 'text-pink-600' : 'text-blue-600'}`}>{type === 'shim' ? '쉼놀이' : '점심시간'}</h4>{isTaken && <span className="text-[9px] bg-white px-2 py-0.5 rounded-full border border-slate-200 font-bold">{slot.studentId}{slot.isTeamBooking ? '+팀' : ''}</span>}</div>
                    <button 
                      onClick={() => toggleReservation(dateStr, type)} 
                      disabled={(isTaken && !isMine && userData.role !== 'admin') || (isMemberOnly && userData.role !== 'admin')} 
                      className={`w-full py-3 rounded-2xl font-black text-sm transition-all transform active:scale-95 ${isMine ? 'bg-red-50 text-red-600 border border-red-100 shadow-sm' : isTaken ? 'bg-slate-200 text-slate-400' : isMemberOnly ? 'bg-slate-50 text-slate-300' : `${activeColor} text-white shadow-lg`}`}
                    >
                      {isMine ? '예약 취소하기' : isTaken ? '예약 불가' : isMemberOnly ? '리더만 신청 가능' : '이 시간 예약하기'}
                    </button>
                  </div>
                );
              })}
            </div>
            {myTeam && <p className="text-[10px] text-center text-indigo-500 font-black mt-4 uppercase animate-pulse">※ {myTeam.leaderId === userData.studentId ? 'Leader Access' : 'Member View Only'}</p>}
          </div>
        </div>
      )}

      {/* Program Action Modal */}
      {programAction && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[800] flex items-center justify-center p-4">
          <div className="bg-white rounded-[3rem] p-8 w-full max-w-sm shadow-2xl animate-in zoom-in duration-200 border-2 border-slate-100">
            <h3 className="text-xl font-black text-slate-800 mb-4">{programAction.type === 'DELETE' ? '삭제 확인' : '활동 관리'}</h3>
            {programAction.type === 'DELETE' ? (
              <p className="text-sm text-slate-500 mb-6 font-bold leading-relaxed">정말로 <span className="text-red-600">[{programAction.payload.title}]</span> 항목을 삭제하시겠습니까?</p>
            ) : (
              <input type="text" value={programAction.payload.title} onChange={e => setProgramAction({...programAction, payload: {...programAction.payload, title: e.target.value}})} className="w-full px-5 py-4 rounded-2xl bg-slate-50 border-none focus:ring-2 focus:ring-blue-500 font-black text-center text-lg mb-6 shadow-inner" placeholder="활동 명칭" />
            )}
            <div className="flex gap-2"><button onClick={() => setProgramAction(null)} className="flex-1 py-4 bg-slate-100 text-slate-500 font-black rounded-2xl hover:bg-slate-200 transition-all">취소</button><button onClick={executeProgramAction} className={`flex-1 py-4 text-white font-black rounded-2xl shadow-lg transition-all active:scale-95 ${programAction.type === 'DELETE' ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'}`}>확인 및 실행</button></div>
          </div>
        </div>
      )}

      <footer className="text-center py-10 opacity-30 text-[10px] font-bold uppercase tracking-widest">&copy; 2026 Hongseong Elementary School Volunteer System</footer>
    </div>
  );
}