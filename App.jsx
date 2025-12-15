import React, { useState, useEffect } from 'react';
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, doc, setDoc, getDoc, getDocs } from 'firebase/firestore';
import firebaseConfig from './firebaseConfig.js';

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firestore
const db = getFirestore(app);

function App() {
  // Guided Day Map state
  const [activities, setActivities] = useState([]);
  const [newActivity, setNewActivity] = useState('');
  const [newStartTime, setNewStartTime] = useState('');
  const [newEndTime, setNewEndTime] = useState('');
  const [isConflict, setIsConflict] = useState(false);
  const [conflictData, setConflictData] = useState({ newTask: '', conflictingActivity: null });

  // Pomodoro Timer state
  const [timeLeft, setTimeLeft] = useState(25 * 60); // 25:00 in seconds
  const [isRunning, setIsRunning] = useState(false);

  // ADHD Tagging state
  const [adhdResponses, setAdhdResponses] = useState([]);
  const [clickedButton, setClickedButton] = useState(null);

  // Daily Review state
  const [showReview, setShowReview] = useState(false);

  // Track if initial data has been loaded
  const [isDataLoaded, setIsDataLoaded] = useState(false);

  // Streak counter state
  const [currentStreak, setCurrentStreak] = useState(0);

  // Get current date string (YYYY-MM-DD)
  const getCurrentDateString = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  // Get date string for N days ago
  const getDateStringForDaysAgo = (daysAgo) => {
    const date = new Date();
    date.setDate(date.getDate() - daysAgo);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  // Calculate streak by checking the last 30 days
  const calculateStreak = async () => {
    try {
      // Get today's document
      const todayDocRef = doc(db, 'dailyData', getCurrentDateString());
      const todayDocSnap = await getDoc(todayDocRef);

      // If there's no data for today, streak is 0
      if (!todayDocSnap.exists()) {
        setCurrentStreak(0);
        return 0;
      }

      let streak = 0;
      let daysChecked = 0;
      
      // Check up to 30 days back
      while (daysChecked < 30) {
        const dateString = getDateStringForDaysAgo(daysChecked);
        const docRef = doc(db, 'dailyData', dateString);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          streak++;
          daysChecked++;
        } else {
          // If we hit a day with no data, stop counting
          break;
        }
      }

      setCurrentStreak(streak);
      
      // Save streak to user_metadata
      const metadataRef = doc(db, 'user_metadata', 'streak');
      await setDoc(metadataRef, {
        currentStreak: streak,
        lastUpdated: new Date().toISOString(),
      });

      return streak;
    } catch (error) {
      console.error('Error calculating streak:', error);
      return 0;
    }
  };

  // Load data from Firestore on mount
  useEffect(() => {
    const loadData = async () => {
      try {
        const dateString = getCurrentDateString();
        const docRef = doc(db, 'dailyData', dateString);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          const data = docSnap.data();
          if (data.activities) {
            setActivities(data.activities);
          }
          if (data.adhdResponses) {
            setAdhdResponses(data.adhdResponses);
          }
        }

        // Calculate and display streak
        await calculateStreak();
      } catch (error) {
        console.error('Error loading data:', error);
      } finally {
        setIsDataLoaded(true);
      }
    };

    loadData();
  }, []); // Run only once on mount

  // Save data to Firestore whenever activities or adhdResponses change
  useEffect(() => {
    // Don't save until data has been loaded to prevent overwriting
    if (!isDataLoaded) return;

    const saveData = async () => {
      try {
        const dateString = getCurrentDateString();
        const docRef = doc(db, 'dailyData', dateString);
        await setDoc(docRef, {
          activities: activities,
          adhdResponses: adhdResponses,
          lastUpdated: new Date().toISOString(),
        });

        // Recalculate streak after saving
        await calculateStreak();
      } catch (error) {
        console.error('Error saving data:', error);
      }
    };

    saveData();
  }, [activities, adhdResponses, isDataLoaded]); // Run whenever activities or adhdResponses change

  // Handle timer countdown
  useEffect(() => {
    let interval = null;
    if (isRunning && timeLeft > 0) {
      interval = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            setIsRunning(false);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isRunning, timeLeft]);

  // Check if it's past 7 PM to show review
  useEffect(() => {
    const checkTime = () => {
      const now = new Date();
      const currentHour = now.getHours();
      const currentMinutes = now.getMinutes();
      const currentTimeMinutes = currentHour * 60 + currentMinutes;
      const sevenPMMinutes = 19 * 60; // 7 PM = 19:00

      if (currentTimeMinutes >= sevenPMMinutes) {
        setShowReview(true);
      }
    };

    // Check immediately
    checkTime();

    // Check every minute
    const interval = setInterval(checkTime, 60000);
    return () => clearInterval(interval);
  }, []);

  // Format time display
  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  // Check if two time slots overlap
  const checkTimeOverlap = (start1, end1, start2, end2) => {
    // Convert time strings to minutes for easier comparison
    const timeToMinutes = (timeStr) => {
      const [hours, minutes] = timeStr.split(':').map(Number);
      return hours * 60 + minutes;
    };
    
    const start1Min = timeToMinutes(start1);
    const end1Min = timeToMinutes(end1);
    const start2Min = timeToMinutes(start2);
    const end2Min = timeToMinutes(end2);
    
    // Check if time slots overlap
    return start1Min < end2Min && start2Min < end1Min;
  };

  // Handle adding activities
  const handleAddActivity = () => {
    if (!newActivity.trim() || !newStartTime || !newEndTime) {
      return;
    }

    // Reset conflict state
    setIsConflict(false);
    setConflictData({ newTask: '', conflictingActivity: null });

    // Check for time slot conflicts
    const conflict = activities.find((activity) =>
      checkTimeOverlap(
        newStartTime,
        newEndTime,
        activity.startTime,
        activity.endTime
      )
    );

    if (conflict) {
      // Conflict found - set conflict state
      setIsConflict(true);
      setConflictData({
        newTask: newActivity,
        newStartTime: newStartTime,
        newEndTime: newEndTime,
        conflictingActivity: conflict,
      });
    } else {
      // No conflict - add the activity
      setActivities([
        ...activities,
        {
          id: Date.now(),
          text: newActivity,
          startTime: newStartTime,
          endTime: newEndTime,
          completed: false,
        },
      ]);
      setNewActivity('');
      setNewStartTime('');
      setNewEndTime('');
    }
  };

  const toggleActivity = (id) => {
    setActivities(
      activities.map((activity) =>
        activity.id === id ? { ...activity, completed: !activity.completed } : activity
      )
    );
  };

  const deleteActivity = (id) => {
    setActivities(activities.filter((activity) => activity.id !== id));
  };

  const toggleTimer = () => {
    setIsRunning(!isRunning);
  };

  const resetTimer = () => {
    setTimeLeft(25 * 60);
    setIsRunning(false);
  };

  // Get the current activity based on the current time
  const getCurrentActivity = () => {
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    
    // Find the activity that should be happening now
    for (const activity of activities) {
      const [startHour, startMin] = activity.startTime.split(':').map(Number);
      const [endHour, endMin] = activity.endTime.split(':').map(Number);
      const startMinutes = startHour * 60 + startMin;
      const endMinutes = endHour * 60 + endMin;
      
      if (currentMinutes >= startMinutes && currentMinutes <= endMinutes) {
        return activity.text;
      }
    }
    
    // If no activity is happening now, return the next upcoming one or "No activity"
    const sortedActivities = [...activities].sort((a, b) => {
      const [aHour, aMin] = a.startTime.split(':').map(Number);
      const [bHour, bMin] = b.startTime.split(':').map(Number);
      return aHour * 60 + aMin - (bHour * 60 + bMin);
    });
    
    for (const activity of sortedActivities) {
      const [startHour, startMin] = activity.startTime.split(':').map(Number);
      const startMinutes = startHour * 60 + startMin;
      
      if (currentMinutes < startMinutes) {
        return activity.text;
      }
    }
    
    return activities.length > 0 ? activities[0].text : 'No scheduled activity';
  };

  const handleADHDTag = (tag) => {
    const timestamp = Date.now();
    const currentActivity = getCurrentActivity();
    
    // Add the response to the array
    setAdhdResponses([
      ...adhdResponses,
      {
        tag,
        timestamp,
        currentActivity,
      }
    ]);
    
    // Visual feedback: show clicked state for 500ms
    setClickedButton(tag);
    setTimeout(() => {
      setClickedButton(null);
    }, 500);
  };

  const keepExistingTask = () => {
    // Just dismiss the conflict without adding the new task
    setIsConflict(false);
    setNewActivity('');
    setNewStartTime('');
    setNewEndTime('');
    setConflictData({ newTask: '', conflictingActivity: null });
  };

  const replaceWithNewTask = () => {
    // Remove the old conflicting activity and add the new one
    const newTask = {
      id: Date.now(),
      text: conflictData.newTask,
      startTime: conflictData.newStartTime,
      endTime: conflictData.newEndTime,
      completed: false,
    };

    setActivities([
      ...activities.filter((activity) => activity.id !== conflictData.conflictingActivity?.id),
      newTask,
    ]);

    setIsConflict(false);
    setNewActivity('');
    setNewStartTime('');
    setNewEndTime('');
    setConflictData({ newTask: '', conflictingActivity: null });
  };

  // DailyReview Component
  const DailyReview = () => {
    const [showQuestion, setShowQuestion] = useState(false);
    const [answer, setAnswer] = useState('');

    const completedActivities = activities.filter(activity => activity.completed);
    
    // Count ADHD tags
    const tagCounts = adhdResponses.reduce((acc, response) => {
      const tag = response.tag;
      acc[tag] = (acc[tag] || 0) + 1;
      return acc;
    }, {});

    const handleBackToApp = () => {
      setShowReview(false);
    };

    const handleUnwind = () => {
      setShowQuestion(true);
    };

    return (
      <div className="w-full max-w-4xl mx-auto">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-800 mb-2">Daily Review</h1>
            <p className="text-gray-600">Reflect on your day</p>
          </div>
          <button
            onClick={handleBackToApp}
            className="px-6 py-3 bg-gray-200 text-gray-800 rounded-lg hover:bg-gray-300 transition-colors font-medium"
          >
            Back to App
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Schedule Summary */}
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <h2 className="text-xl font-semibold text-gray-800 mb-4">Schedule Summary</h2>
            
            {completedActivities.length === 0 ? (
              <div className="text-center py-8 text-gray-400">
                <p>No completed activities yet.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {completedActivities.map((activity) => (
                  <div
                    key={activity.id}
                    className="flex items-center gap-3 p-3 bg-green-50 border border-green-200 rounded-lg"
                  >
                    <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    <div className="flex-1">
                      <p className="text-gray-800 font-medium">{activity.text}</p>
                      <p className="text-xs text-gray-500">{activity.startTime} - {activity.endTime}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Tag Summary */}
          <div className="bg-white rounded-lg border border-gray-200 p-6">
            <h2 className="text-xl font-semibold text-gray-800 mb-4">Tag Summary</h2>
            
            {adhdResponses.length === 0 ? (
              <div className="text-center py-8 text-gray-400">
                <p>No ADHD tags recorded today.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {Object.entries(tagCounts).map(([tag, count]) => {
                  let bgColor, textColor, borderColor, icon;
                  if (tag === '@Distracted') {
                    bgColor = 'bg-yellow-50';
                    textColor = 'text-yellow-800';
                    borderColor = 'border-yellow-200';
                  } else if (tag === '@Hyperfocused') {
                    bgColor = 'bg-green-50';
                    textColor = 'text-green-800';
                    borderColor = 'border-green-200';
                  } else {
                    bgColor = 'bg-blue-50';
                    textColor = 'text-blue-800';
                    borderColor = 'border-blue-200';
                  }

                  return (
                    <div
                      key={tag}
                      className={`${bgColor} ${borderColor} border-2 rounded-lg p-4`}
                    >
                      <div className="flex items-center justify-between">
                        <p className={`font-semibold ${textColor}`}>{tag}</p>
                        <div className="flex items-center gap-2">
                          <div className="bg-white px-3 py-1 rounded-lg border-2 border-gray-300">
                            <span className="text-2xl font-bold text-gray-800">{count}</span>
                          </div>
                          <span className="text-sm text-gray-600">times</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* FunQnAUnwind Component */}
        <div className="mt-8 bg-gradient-to-br from-pink-50 to-purple-50 rounded-2xl border-2 border-pink-200 p-6 shadow-lg">
          <h2 className="text-2xl font-bold text-purple-600 mb-4 flex items-center gap-2">
            <span className="text-3xl">🎈</span>
            Fun Q&A Unwind
          </h2>
          
          {!showQuestion ? (
            <div className="text-center py-8">
              <button
                onClick={handleUnwind}
                className="px-8 py-4 bg-gradient-to-r from-pink-500 to-purple-600 text-white rounded-2xl hover:from-pink-600 hover:to-purple-700 transition-all font-bold text-xl shadow-xl transform hover:scale-105 animate-bounce"
              >
                Click to Unwind 🎉
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="bg-white rounded-xl p-6 border-2 border-pink-300 shadow-md">
                <p className="text-lg font-semibold text-purple-800 mb-2">Question:</p>
                <p className="text-xl text-gray-800 font-medium">If you could teleport to any dessert, which one would it be? 🍰</p>
              </div>
              
              <div>
                <label className="block text-sm font-semibold text-purple-700 mb-2">Your Answer:</label>
                <textarea
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  placeholder="Write your answer here... 🍪"
                  rows="4"
                  className="w-full px-4 py-3 border-2 border-pink-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-pink-400 focus:border-pink-400 text-sm bg-white shadow-inner"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  // ConflictModal Component
  const ConflictModal = () => {
    const [urgencyAnswer, setUrgencyAnswer] = useState('');
    const [energyAnswer, setEnergyAnswer] = useState('');
    const [focusAnswer, setFocusAnswer] = useState('');

    if (!isConflict) return null;

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4">
        <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-2xl w-full mx-4 border-4 border-red-500 max-h-[90vh] overflow-y-auto">
          <div className="flex items-center mb-6">
            <div className="flex-shrink-0 w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mr-4">
              <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-red-600">Schedule Conflict Detected</h2>
          </div>

          <div className="space-y-4 mb-6">
            <div className="bg-red-50 border-2 border-red-200 rounded-lg p-4">
              <p className="text-sm font-semibold text-red-700 mb-2">New Activity:</p>
              <p className="text-gray-800 font-medium">{conflictData.newTask}</p>
              <p className="text-gray-600 text-sm mt-1">
                {conflictData.newStartTime} - {conflictData.newEndTime}
              </p>
            </div>

            <div className="bg-yellow-50 border-2 border-yellow-200 rounded-lg p-4">
              <p className="text-sm font-semibold text-yellow-700 mb-2">Existing Activity:</p>
              <p className="text-gray-800 font-medium">{conflictData.conflictingActivity?.text}</p>
              <p className="text-gray-600 text-sm mt-1">
                {conflictData.conflictingActivity?.startTime} - {conflictData.conflictingActivity?.endTime}
              </p>
            </div>
          </div>

          <div className="mb-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">Guided Battle Questions</h3>
            
            <div className="space-y-4">
              <div>
                <p className="text-sm font-medium text-gray-700 mb-2">
                  Urgency: Which activity has a deadline today?
                </p>
                <textarea
                  value={urgencyAnswer}
                  onChange={(e) => setUrgencyAnswer(e.target.value)}
                  placeholder="Reflect on urgency..."
                  rows="2"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                />
              </div>

              <div>
                <p className="text-sm font-medium text-gray-700 mb-2">
                  Energy: Which activity will give me more energy, not take it away?
                </p>
                <textarea
                  value={energyAnswer}
                  onChange={(e) => setEnergyAnswer(e.target.value)}
                  placeholder="Consider your energy levels..."
                  rows="2"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                />
              </div>

              <div>
                <p className="text-sm font-medium text-gray-700 mb-2">
                  Focus: If I do "{conflictData.conflictingActivity?.text}" first, will I still have the bandwidth to do "{conflictData.newTask}" later?
                </p>
                <textarea
                  value={focusAnswer}
                  onChange={(e) => setFocusAnswer(e.target.value)}
                  placeholder="Think about your mental bandwidth..."
                  rows="2"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <button
              onClick={keepExistingTask}
              className="w-full px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-semibold text-lg shadow-lg"
            >
              Keep the Existing Task
            </button>
            
            <button
              onClick={replaceWithNewTask}
              className="w-full px-6 py-3 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors font-semibold text-lg shadow-lg"
            >
              Replace with New Task
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <ConflictModal />
      <div className="flex">
        {/* Sidebar with ADHD Tagging Buttons */}
        <div className="w-64 bg-white border-r border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-700 mb-4">Quick Tags</h2>
          <div className="space-y-3">
            <button
              onClick={() => handleADHDTag('@Distracted')}
              className={`w-full px-4 py-3 rounded-lg border transition-all font-medium transform ${
                clickedButton === '@Distracted'
                  ? 'bg-yellow-500 text-white border-yellow-600 scale-95 shadow-lg'
                  : 'bg-yellow-100 text-yellow-800 border-yellow-300 hover:bg-yellow-200 hover:scale-105'
              }`}
            >
              @Distracted
            </button>
            <button
              onClick={() => handleADHDTag('@Hyperfocused')}
              className={`w-full px-4 py-3 rounded-lg border transition-all font-medium transform ${
                clickedButton === '@Hyperfocused'
                  ? 'bg-green-500 text-white border-green-600 scale-95 shadow-lg'
                  : 'bg-green-100 text-green-800 border-green-300 hover:bg-green-200 hover:scale-105'
              }`}
            >
              @Hyperfocused
            </button>
            <button
              onClick={() => handleADHDTag('@Switching')}
              className={`w-full px-4 py-3 rounded-lg border transition-all font-medium transform ${
                clickedButton === '@Switching'
                  ? 'bg-blue-500 text-white border-blue-600 scale-95 shadow-lg'
                  : 'bg-blue-100 text-blue-800 border-blue-300 hover:bg-blue-200 hover:scale-105'
              }`}
            >
              @Switching
            </button>
          </div>
        </div>

        {/* Main Content */}
        <div className="flex-1 p-8">
          {showReview ? (
            <DailyReview />
          ) : (
            <>
              {/* Header */}
              <div className="mb-8">
                {/* Streak Display */}
                <div className="mb-4 flex items-center justify-center">
                  <div className="bg-gradient-to-r from-orange-500 to-red-500 rounded-2xl shadow-xl px-8 py-4 transform hover:scale-105 transition-transform">
                    <div className="flex items-center gap-4">
                      <div className="text-5xl">🔥</div>
                      <div className="text-center">
                        <p className="text-white text-sm font-semibold">Day Streak</p>
                        <p className="text-white text-4xl font-bold">{currentStreak}</p>
                      </div>
                      <div className="text-white">
                        {currentStreak === 0 && <p className="text-xs">Start your streak today!</p>}
                        {currentStreak > 0 && currentStreak < 7 && <p className="text-xs">Keep going!</p>}
                        {currentStreak >= 7 && currentStreak < 14 && <p className="text-xs">Week streak! 🎉</p>}
                        {currentStreak >= 14 && <p className="text-xs">Incredible! 💪</p>}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <h1 className="text-3xl font-bold text-gray-800 mb-2">Overthinker's App</h1>
                    <p className="text-gray-600">Stay focused and organized</p>
                  </div>
                  <button
                    onClick={() => setShowReview(true)}
                    className="px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors font-medium shadow-lg"
                  >
                    Review Day
                  </button>
                </div>
              </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Guided Day Map Section */}
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <h2 className="text-xl font-semibold text-gray-800 mb-4">Guided Day Map</h2>
              
              {/* Input Section */}
              <div className="mb-6">
                <input
                  type="text"
                  value={newActivity}
                  onChange={(e) => setNewActivity(e.target.value)}
                  placeholder="Activity name..."
                  className="w-full px-4 py-2 mb-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <div className="flex gap-3 mb-3">
                  <div className="flex-1">
                    <label className="block text-sm text-gray-600 mb-1">Start Time</label>
                    <input
                      type="time"
                      value={newStartTime}
                      onChange={(e) => setNewStartTime(e.target.value)}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div className="flex-1">
                    <label className="block text-sm text-gray-600 mb-1">End Time</label>
                    <input
                      type="time"
                      value={newEndTime}
                      onChange={(e) => setNewEndTime(e.target.value)}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
                <button
                  onClick={handleAddActivity}
                  className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
                >
                  Add Activity
                </button>
              </div>

              {/* Activities List */}
              <div className="space-y-2">
                {activities.length === 0 ? (
                  <div className="text-center py-8 text-gray-400">
                    <p>No activities yet. Add one above!</p>
                  </div>
                ) : (
                  activities.map((activity) => (
                    <div
                      key={activity.id}
                      className={`flex items-center gap-3 p-3 rounded-lg border ${
                        activity.completed
                          ? 'bg-green-50 border-green-200'
                          : 'bg-gray-50 border-gray-200'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={activity.completed}
                        onChange={() => toggleActivity(activity.id)}
                        className="w-5 h-5 text-blue-600 rounded focus:ring-blue-500 cursor-pointer"
                      />
                      <div className="flex-1">
                        <span
                          className={`block ${
                            activity.completed
                              ? 'line-through text-gray-500'
                              : 'text-gray-800'
                          }`}
                        >
                          {activity.text}
                        </span>
                        <span className="text-xs text-gray-500">
                          {activity.startTime} - {activity.endTime}
                        </span>
                      </div>
                      <button
                        onClick={() => deleteActivity(activity.id)}
                        className="text-red-500 hover:text-red-700 px-2 py-1 rounded transition-colors text-sm"
                      >
                        Remove
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Pomodoro Timer Section */}
            <div className="bg-white rounded-lg border border-gray-200 p-6">
              <h2 className="text-xl font-semibold text-gray-800 mb-4">Pomodoro Timer</h2>
              
              <div className="flex flex-col items-center justify-center py-8">
                <div className="text-6xl font-bold text-blue-600 mb-8 font-mono">
                  {formatTime(timeLeft)}
                </div>
                
                <div className="flex gap-4">
                  <button
                    onClick={toggleTimer}
                    className={`px-6 py-3 rounded-lg font-medium transition-colors ${
                      isRunning
                        ? 'bg-orange-500 hover:bg-orange-600 text-white'
                        : 'bg-green-500 hover:bg-green-600 text-white'
                    }`}
                  >
                    {isRunning ? 'Pause' : 'Start'}
                  </button>
                  <button
                    onClick={resetTimer}
                    className="px-6 py-3 bg-gray-200 text-gray-800 rounded-lg hover:bg-gray-300 transition-colors font-medium"
                  >
                    Reset
                  </button>
                </div>

                <p className="text-gray-500 text-sm mt-6 text-center">
                  Focus for 25 minutes, then take a 5-minute break
                </p>
              </div>
            </div>
          </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default App;
