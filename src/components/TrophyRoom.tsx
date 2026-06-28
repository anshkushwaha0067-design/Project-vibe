/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Compass, Zap, ShieldAlert, Award, Crown, Trophy, Sparkles } from 'lucide-react';
import { Badge } from '../data/initialData';

interface TrophyRoomProps {
  userPoints: number;
  unlockedBadges: string[];
  badges: Badge[];
}

export default function TrophyRoom({ userPoints, unlockedBadges, badges }: TrophyRoomProps) {
  const currentLevel = Math.floor(userPoints / 500) + 1;
  const currentLevelMinXp = (currentLevel - 1) * 500;
  const nextLevelXp = currentLevel * 500;
  const pointsInCurrentLevel = userPoints - currentLevelMinXp;
  const xpRequiredForNextLevel = 500;
  const xpPercent = Math.min(100, Math.floor((pointsInCurrentLevel / xpRequiredForNextLevel) * 100));

  const renderBadgeIcon = (iconName: string, colorClass: string) => {
    const classProps = `w-6 h-6 text-white`;
    switch (iconName) {
      case 'Compass': return <Compass className={classProps} />;
      case 'Zap': return <Zap className={classProps} />;
      case 'ShieldAlert': return <ShieldAlert className={classProps} />;
      case 'Award': return <Award className={classProps} />;
      case 'Crown': return <Crown className={classProps} />;
      default: return <Trophy className={classProps} />;
    }
  };

  return (
    <div id="trophy-room" className="bg-white/10 backdrop-blur-xl border border-white/15 rounded-2xl p-5 shadow-2xl text-white">
      {/* Level & XP Stats Header */}
      <div className="flex items-center justify-between gap-4 mb-4">
        <div className="flex items-center gap-3">
          <div className="relative flex items-center justify-center w-14 h-14 bg-gradient-to-br from-pink-500 to-violet-600 rounded-2xl shadow-lg border border-white/20 text-white font-black text-xl font-mono">
            <span className="absolute top-0 right-0 w-2 h-2 bg-pink-400 rounded-full animate-ping" />
            Lvl {currentLevel}
          </div>
          <div>
            <h2 className="text-base font-black text-white flex items-center gap-1">
              User Achievements
              <Sparkles className="w-4 h-4 text-pink-300 animate-pulse" />
            </h2>
            <div className="flex items-center gap-1 mt-0.5">
              <span className="text-sm font-bold text-pink-200 font-mono">{userPoints.toLocaleString()}</span>
              <span className="text-[10px] font-bold text-white/50 uppercase">total points earned</span>
            </div>
          </div>
        </div>

        <div className="text-right text-xs text-white/80 font-semibold font-mono bg-white/10 px-3 py-1.5 border border-white/10 rounded-xl">
          {xpPercent}% to Level {currentLevel + 1}
        </div>
      </div>

      {/* Level Progress Bar */}
      <div className="space-y-1 mb-6">
        <div className="w-full bg-black/25 rounded-full h-3.5 border border-white/10 p-0.5 overflow-hidden">
          <div 
            className="bg-gradient-to-r from-pink-500 via-pink-400 to-violet-500 h-full rounded-full transition-all duration-500 shadow-[0_0_12px_rgba(236,72,153,0.4)]"
            style={{ width: `${xpPercent}%` }}
          />
        </div>
        <div className="flex justify-between text-[10px] text-white/50 font-mono font-bold">
          <span>{currentLevelMinXp} points</span>
          <span>{pointsInCurrentLevel} / {xpRequiredForNextLevel} points earned in this level</span>
          <span>{nextLevelXp} points</span>
        </div>
      </div>

      {/* Achievement Badges Grid */}
      <div>
        <h3 className="text-xs font-bold text-white/60 uppercase tracking-widest mb-3.5">
          Achievement Badges ({unlockedBadges.length} / {badges.length} Unlocked)
        </h3>
        
        <div className="grid grid-cols-1 gap-2.5">
          {badges.map((badge) => {
            const isUnlocked = unlockedBadges.includes(badge.id);
            
            return (
              <div
                id={`badge-card-${badge.id}`}
                key={badge.id}
                className={`p-3 rounded-xl border flex items-center gap-3.5 transition-all duration-300 ${
                  isUnlocked
                    ? 'bg-white/10 border-white/15 shadow-md'
                    : 'bg-black/20 border-white/5 opacity-50'
                }`}
              >
                {/* Badge Icon Shield */}
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border shadow-sm ${
                  isUnlocked 
                    ? `bg-gradient-to-br ${badge.colorClass} border-white/10` 
                    : 'bg-white/5 border-white/10 text-white/30'
                }`}>
                  {renderBadgeIcon(badge.iconName, badge.colorClass)}
                </div>

                {/* Badge Details */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-xs font-bold ${isUnlocked ? 'text-white' : 'text-white/40'}`}>
                      {badge.title}
                    </span>
                    {isUnlocked ? (
                      <span className="text-[9px] bg-pink-500/15 text-pink-300 border border-pink-500/20 font-bold px-1.5 py-0.5 rounded-full flex items-center gap-0.5">
                        <Trophy className="w-2.5 h-2.5" />
                        Unlocked
                      </span>
                    ) : (
                      <span className="text-[9px] text-white/40 font-semibold font-mono">
                        Lock: {badge.requiredPoints} pts
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-white/70 mt-0.5 leading-relaxed truncate">
                    {badge.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
