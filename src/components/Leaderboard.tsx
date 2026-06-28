/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Award, Plus, Trophy, Sparkles, Zap, Crown, Trash2 } from 'lucide-react';
import { Friend } from '../types';

interface LeaderboardProps {
  friends: Friend[];
  onAddFriend: (name: string, points: number) => void;
  onRemoveFriend?: (id: string) => void;
  competitionActive: boolean;
  onToggleCompetition: () => void;
  isPremium?: boolean;
  hasCustomFrame?: boolean;
}

export default function Leaderboard({ 
  friends, 
  onAddFriend, 
  onRemoveFriend,
  competitionActive, 
  onToggleCompetition,
  isPremium = false,
  hasCustomFrame = false
}: LeaderboardProps) {
  // Sort friends by points descending to determine active rank
  const sortedFriends = [...friends].sort((a, b) => b.points - a.points);

  const getUserRank = () => {
    const userIndex = sortedFriends.findIndex(f => f.isUser);
    return userIndex + 1;
  };

  return (
    <div id="leaderboard" className="bg-white/10 backdrop-blur-xl border border-white/15 rounded-2xl p-5 shadow-2xl text-white">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <div className="p-2 bg-pink-500/15 rounded-lg text-pink-400">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">Regional Guild Standings</h2>
            <p className="text-xs text-white/60">Compete with friends & climb ranks</p>
          </div>
        </div>
      </div>

      {/* Leaderboard Competitor List */}
      <div className="space-y-2 max-h-[290px] overflow-y-auto pr-1">
        {sortedFriends.map((friend, index) => {
          const rank = index + 1;
          const isUser = friend.isUser;
          
          let medalColorClass = 'text-slate-400';
          let borderHighlight = 'border-white/5 bg-white/5 hover:bg-white/10 hover:border-white/10';
          if (rank === 1) {
            medalColorClass = 'text-pink-400 drop-shadow-[0_0_8px_rgba(236,72,153,0.4)]';
          } else if (rank === 2) {
            medalColorClass = 'text-slate-200';
          } else if (rank === 3) {
            medalColorClass = 'text-amber-500';
          }

          if (isUser) {
            if (hasCustomFrame) {
              borderHighlight = 'bg-gradient-to-r from-amber-500/20 to-yellow-500/20 border-yellow-400 shadow-[0_0_15px_rgba(250,204,21,0.25)] ring-2 ring-yellow-400/40';
            } else {
              borderHighlight = 'bg-gradient-to-r from-pink-500/20 to-violet-500/20 border-pink-500/40 shadow-pink-500/10 shadow-lg ring-1 ring-pink-500/30';
            }
          }

          return (
            <div
              id={`leaderboard-row-${friend.id}`}
              key={friend.id}
              className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border transition-all duration-300 hover:translate-x-1 ${borderHighlight}`}
            >
              <div className="flex items-center gap-3">
                {/* Rank Number / Medal */}
                <div className="w-6 flex items-center justify-center font-mono font-bold text-sm">
                  {rank <= 3 ? (
                    <Award className={`w-5 h-5 ${medalColorClass}`} />
                  ) : (
                    <span className="text-white/40 text-xs">{rank}</span>
                  )}
                </div>

                {/* Avatar Color */}
                <div className={`relative w-8 h-8 rounded-full ${friend.avatarColor} flex items-center justify-center text-xs font-bold text-white shrink-0`}>
                  {isUser && hasCustomFrame && (
                    <Crown className="w-4 h-4 text-yellow-400 absolute -top-2.5 -right-1 drop-shadow-[0_0_6px_rgba(250,204,21,0.7)] rotate-12 animate-bounce" />
                  )}
                  {friend.name.split(' ').map(n => n[0]).join('')}
                </div>

                {/* Name */}
                <div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className={`text-sm font-semibold ${isUser ? 'text-pink-200 font-bold' : 'text-white/90'}`}>
                      {friend.name}
                    </span>
                    {friend.isGoogleContact && (
                      <span className="text-[8px] bg-blue-500/20 text-blue-300 font-bold px-1.5 py-0.2 rounded border border-blue-500/30 font-mono">
                        Google
                      </span>
                    )}
                    {isUser && (
                      <span className="text-[9px] bg-pink-500/20 text-pink-300 font-bold px-1.5 py-0.2 rounded-full border border-pink-500/30 animate-pulse">
                        YOU
                      </span>
                    )}
                    {isUser && isPremium && (
                      <span className="text-[9px] bg-yellow-500/20 text-yellow-300 font-bold px-1.5 py-0.2 rounded-full border border-yellow-500/30 animate-pulse flex items-center gap-0.5">
                        <Sparkles className="w-2.5 h-2.5" /> ELITE
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-white/50">
                    Level {friend.level} Questor
                  </span>
                </div>
              </div>

              {/* Points & Actions */}
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <div className={`text-sm font-bold font-mono flex items-center justify-end gap-0.5 ${isUser ? 'text-pink-300' : 'text-white/90'}`}>
                    <span>{friend.points.toLocaleString()}</span>
                    <span className="text-[10px] font-bold text-white/40">XP</span>
                  </div>
                  {isUser && rank > 1 && (
                    <div className="text-[9px] text-pink-300 font-semibold">
                      {sortedFriends[index - 1].points - friend.points} XP to next rank
                    </div>
                  )}
                </div>

                {!isUser && onRemoveFriend && (
                  <button
                    onClick={() => onRemoveFriend(friend.id)}
                    className="p-1.5 hover:bg-rose-500/20 text-white/40 hover:text-rose-300 rounded-lg transition-colors cursor-pointer shrink-0"
                    title="Remove Competitor"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* active simulation switch */}
      <div className="mt-4 border-t border-white/10 pt-3 flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-pink-300" />
          <span className="text-xs text-white/50">Dynamic Competition Mode</span>
        </div>
        <button
          id="btn-toggle-competition"
          onClick={onToggleCompetition}
          className={`px-2.5 py-1 rounded-full text-[10px] font-bold transition-all border cursor-pointer ${
            competitionActive 
              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30 shadow-[0_0_8px_rgba(16,185,129,0.1)]' 
              : 'bg-white/10 text-white/60 border-white/10 hover:text-white'
          }`}
          title="Simulate active friends completing quests as time progresses"
        >
          {competitionActive ? '● Live Racing' : 'Paused'}
        </button>
      </div>
    </div>
  );
}
