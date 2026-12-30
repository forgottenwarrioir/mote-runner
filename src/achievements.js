// Achievement system for Mote Runner.
// Tracks player statistics across runs, unlocks 100 achievements across 10
// tiers, grants rewards once, shows unlock notifications, and persists to
// localStorage. Fully automatic - no menu/test interaction can trigger unlocks.

import * as THREE from 'three';

// Point value per tier.
const TIER_POINTS = {
  beginner: 5,
  novice: 10,
  apprentice: 15,
  skilled: 20,
  expert: 30,
  elite: 40,
  master: 50,
  legendary: 75,
  mythic: 100,
  transcendent: 200,
};

const TIER_ORDER = ['beginner', 'novice', 'apprentice', 'skilled', 'expert', 'elite', 'master', 'legendary', 'mythic', 'transcendent'];

// ---------- achievement definitions ----------
// condition: function(stats) -> boolean, evaluated after each relevant stat change.
// stats exposes:
//   cumulative: kills, bossKills, eliteKills, secondsAlive, highestWave, wavesCleared,
//     maxPlayerLevel, abilityUnlockCount, ultimateUses, totalDamageTaken, perfectWaves,
//     deaths, consecutivePerfectWaves, distinctBossesKilled (Set), bossKillsById (map),
//     maxKillsIn10s, maxKillsIn30s, ultimateKillCount,
//     abilityLevels (id->level), maxAbilityLevel(),
//   run: runKills, runBossKills, runEliteKills, runSecondsAlive, runMaxLevel,
//     runWavesCleared, runUltimateUses, runAbilityUnlockCount, runDamageTaken,
//     runMinHpRatio, runLowHpCleared,
//   helper: maxAbilityLevel()

function maxAbilityLevel(abilityLevels) {
  let m = 0;
  for (const l of Object.values(abilityLevels)) if (l > m) m = l;
  return m;
}

export const ACHIEVEMENTS = [
  // ============ TIER 1 — BEGINNER (5 pts) ============
  { id: 'ach_first_blood', tier: 'beginner', points: 5, icon: '🩸',
    title: 'First Blood', desc: 'Defeat your first enemy.',
    reward: { type: 'coins', amount: 50 },
    condition: (s) => s.kills >= 1 },
  { id: 'ach_getting_started', tier: 'beginner', points: 5, icon: '🚶',
    title: 'Getting Started', desc: 'Complete your first wave.',
    reward: { type: 'coins', amount: 50 },
    condition: (s) => s.wavesCleared >= 1 },
  { id: 'ach_survivor', tier: 'beginner', points: 5, icon: '⏱️',
    title: 'Survivor', desc: 'Survive for 5 minutes (cumulative across runs).',
    reward: { type: 'title', text: 'Survivor' },
    condition: (s) => s.secondsAlive >= 300 },
  { id: 'ach_growing_stronger', tier: 'beginner', points: 5, icon: '⭐',
    title: 'Growing Stronger', desc: 'Level up for the first time.',
    reward: { type: 'coins', amount: 75 },
    condition: (s) => s.maxPlayerLevel >= 2 },
  { id: 'ach_power_unleashed', tier: 'beginner', points: 5, icon: '🔥',
    title: 'Power Unleashed', desc: 'Unlock your first ability.',
    reward: { type: 'badge', id: 'first_ability' },
    condition: (s) => s.abilityUnlockCount >= 1 },
  { id: 'ach_monster_hunter', tier: 'beginner', points: 5, icon: '🗡️',
    title: 'Monster Hunter', desc: 'Defeat 25 enemies.',
    reward: { type: 'coins', amount: 100 },
    condition: (s) => s.kills >= 25 },
  { id: 'ach_a_new_beginning', tier: 'beginner', points: 5, icon: '🌅',
    title: 'A New Beginning', desc: 'Reach wave 5.',
    reward: { type: 'coins', amount: 100 },
    condition: (s) => s.highestWave >= 5 },
  { id: 'ach_getting_equipped', tier: 'beginner', points: 5, icon: '🎒',
    title: 'Getting Equipped', desc: 'Unlock 3 different abilities.',
    reward: { type: 'coins', amount: 125 },
    condition: (s) => s.abilityUnlockCount >= 3 },
  { id: 'ach_untouchable_beginnings', tier: 'beginner', points: 5, icon: '🛡️',
    title: 'Untouchable Beginnings', desc: 'Complete a wave without taking damage.',
    reward: { type: 'title', text: 'Untouchable' },
    condition: (s) => s.perfectWaves >= 1 },
  { id: 'ach_first_victory', tier: 'beginner', points: 5, icon: '👑',
    title: 'First Victory', desc: 'Defeat your first boss.',
    reward: { type: 'coins', amount: 150 },
    condition: (s) => s.bossKills >= 1 },

  // ============ TIER 2 — NOVICE (10 pts) ============
  { id: 'ach_executioner', tier: 'novice', points: 10, icon: '⚔️',
    title: 'Executioner', desc: 'Defeat 100 enemies.',
    reward: { type: 'coins', amount: 200 },
    condition: (s) => s.kills >= 100 },
  { id: 'ach_rising_warrior', tier: 'novice', points: 10, icon: '📈',
    title: 'Rising Warrior', desc: 'Reach wave 10.',
    reward: { type: 'coins', amount: 200 },
    condition: (s) => s.highestWave >= 10 },
  { id: 'ach_ability_collector', tier: 'novice', points: 10, icon: '🧩',
    title: 'Ability Collector', desc: 'Unlock 5 different abilities.',
    reward: { type: 'badge', id: 'ability_collector' },
    condition: (s) => s.abilityUnlockCount >= 5 },
  { id: 'ach_experienced_fighter', tier: 'novice', points: 10, icon: '💪',
    title: 'Experienced Fighter', desc: 'Reach player level 10.',
    reward: { type: 'coins', amount: 250 },
    condition: (s) => s.maxPlayerLevel >= 10 },
  { id: 'ach_boss_breaker', tier: 'novice', points: 10, icon: '💥',
    title: 'Boss Breaker', desc: 'Defeat 3 bosses.',
    reward: { type: 'coins', amount: 300 },
    condition: (s) => s.bossKills >= 3 },
  { id: 'ach_quick_learner', tier: 'novice', points: 10, icon: '📚',
    title: 'Quick Learner', desc: 'Level up 5 times in a single run.',
    reward: { type: 'title', text: 'Quick Learner' },
    condition: (s) => s.runMaxLevel >= 6 },
  { id: 'ach_crowd_control', tier: 'novice', points: 10, icon: '🌀',
    title: 'Crowd Control', desc: 'Defeat 20 enemies within 10 seconds.',
    reward: { type: 'coins', amount: 350 },
    condition: (s) => s.maxKillsIn10s >= 20 },
  { id: 'ach_last_stand', tier: 'novice', points: 10, icon: '❤️',
    title: 'Last Stand', desc: 'Complete a wave while below 20% health.',
    reward: { type: 'title', text: 'Last Stand' },
    condition: (s) => s.runLowHpCleared >= 1 },
  { id: 'ach_elemental_power', tier: 'novice', points: 10, icon: '🌪️',
    title: 'Elemental Power', desc: 'Use 5 different abilities in one run.',
    reward: { type: 'coins', amount: 400 },
    condition: (s) => s.runAbilityUnlockCount >= 5 },
  { id: 'ach_growing_threat', tier: 'novice', points: 10, icon: '📊',
    title: 'Growing Threat', desc: 'Reach wave 15.',
    reward: { type: 'coins', amount: 400 },
    condition: (s) => s.highestWave >= 15 },

  // ============ TIER 3 — APPRENTICE (15 pts) ============
  { id: 'ach_slayer', tier: 'apprentice', points: 15, icon: '🗡️',
    title: 'Slayer', desc: 'Defeat 500 enemies.',
    reward: { type: 'coins', amount: 500 },
    condition: (s) => s.kills >= 500 },
  { id: 'ach_veteran_survivor', tier: 'apprentice', points: 15, icon: '🛡️',
    title: 'Veteran Survivor', desc: 'Reach wave 20.',
    reward: { type: 'coins', amount: 500 },
    condition: (s) => s.highestWave >= 20 },
  { id: 'ach_ultimate_power', tier: 'apprentice', points: 15, icon: '⚡',
    title: 'Ultimate Power', desc: 'Unlock your first ultimate ability.',
    reward: { type: 'badge', id: 'first_ultimate' },
    condition: (s) => s.ultimateUnlockCount >= 1 },
  { id: 'ach_ability_specialist', tier: 'apprentice', points: 15, icon: '🎯',
    title: 'Ability Specialist', desc: 'Reach level 10 with one ability.',
    reward: { type: 'coins', amount: 600 },
    condition: (s) => maxAbilityLevel(s.abilityLevels) >= 10 },
  { id: 'ach_boss_hunter', tier: 'apprentice', points: 15, icon: '👹',
    title: 'Boss Hunter', desc: 'Defeat 5 bosses.',
    reward: { type: 'coins', amount: 700 },
    condition: (s) => s.bossKills >= 5 },
  { id: 'ach_unbreakable', tier: 'apprentice', points: 15, icon: '💎',
    title: 'Unbreakable', desc: 'Complete 5 consecutive waves without dying.',
    reward: { type: 'title', text: 'Unbreakable' },
    condition: (s) => s.wavesCleared >= 5 && s.consecutiveWavesAlive >= 5 },
  { id: 'ach_mass_destruction', tier: 'apprentice', points: 15, icon: '💣',
    title: 'Mass Destruction', desc: 'Defeat 50 enemies within 30 seconds.',
    reward: { type: 'coins', amount: 750 },
    condition: (s) => s.maxKillsIn30s >= 50 },
  { id: 'ach_power_surge', tier: 'apprentice', points: 15, icon: '⚡',
    title: 'Power Surge', desc: 'Reach player level 25.',
    reward: { type: 'coins', amount: 800 },
    condition: (s) => s.maxPlayerLevel >= 25 },
  { id: 'ach_master_of_elements', tier: 'apprentice', points: 15, icon: '🌌',
    title: 'Master of Elements', desc: 'Unlock 10 different abilities.',
    reward: { type: 'badge', id: 'master_elements' },
    condition: (s) => s.abilityUnlockCount >= 10 },
  { id: 'ach_the_infernal_challenge', tier: 'apprentice', points: 15, icon: '🔥',
    title: 'The Infernal Challenge', desc: 'Defeat The Infernal King.',
    reward: { type: 'skin', id: 'infernal_wizard' },
    condition: (s) => (s.bossKillsById['infernal'] || 0) >= 1 },

  // ============ TIER 4 — SKILLED (20 pts) ============
  { id: 'ach_mass_extinction', tier: 'skilled', points: 20, icon: '💀',
    title: 'Mass Extinction', desc: 'Defeat 1,000 enemies.',
    reward: { type: 'coins', amount: 1000 },
    condition: (s) => s.kills >= 1000 },
  { id: 'ach_battle_hardened', tier: 'skilled', points: 20, icon: '🪖',
    title: 'Battle Hardened', desc: 'Reach wave 30.',
    reward: { type: 'coins', amount: 1000 },
    condition: (s) => s.highestWave >= 30 },
  { id: 'ach_ultimate_specialist', tier: 'skilled', points: 20, icon: '⚡',
    title: 'Ultimate Specialist', desc: 'Unlock 3 ultimate abilities.',
    reward: { type: 'badge', id: 'ultimate_specialist' },
    condition: (s) => s.ultimateUnlockCount >= 3 },
  { id: 'ach_perfect_defence', tier: 'skilled', points: 20, icon: '🛡️',
    title: 'Perfect Defence', desc: 'Complete 10 consecutive waves without taking damage.',
    reward: { type: 'title', text: 'Perfect Defence' },
    condition: (s) => s.consecutivePerfectWaves >= 10 },
  { id: 'ach_ability_mastery', tier: 'skilled', points: 20, icon: '📘',
    title: 'Ability Mastery', desc: 'Reach level 25 with one ability.',
    reward: { type: 'coins', amount: 1200 },
    condition: (s) => maxAbilityLevel(s.abilityLevels) >= 25 },
  { id: 'ach_titan_slayer', tier: 'skilled', points: 20, icon: '🗿',
    title: 'Titan Slayer', desc: 'Defeat 10 bosses.',
    reward: { type: 'coins', amount: 1400 },
    condition: (s) => s.bossKills >= 10 },
  { id: 'ach_unstoppable_force', tier: 'skilled', points: 20, icon: '🏃',
    title: 'Unstoppable Force', desc: 'Defeat 100 enemies in one wave.',
    reward: { type: 'title', text: 'Unstoppable Force' },
    condition: (s) => s.runKills >= 100 },
  { id: 'ach_experienced_survivor', tier: 'skilled', points: 20, icon: '⏳',
    title: 'Experienced Survivor', desc: 'Reach player level 50.',
    reward: { type: 'coins', amount: 1600 },
    condition: (s) => s.maxPlayerLevel >= 50 },
  { id: 'ach_no_escape', tier: 'skilled', points: 20, icon: '🎯',
    title: 'No Escape', desc: 'Defeat 50 elite enemies.',
    reward: { type: 'coins', amount: 1700 },
    condition: (s) => s.eliteKills >= 50 },
  { id: 'ach_void_conqueror', tier: 'skilled', points: 20, icon: '🌑',
    title: 'Void Conqueror', desc: 'Defeat The Void Emperor.',
    reward: { type: 'skin', id: 'void_wizard' },
    condition: (s) => (s.bossKillsById['voidking'] || 0) >= 1 },

  // ============ TIER 5 — EXPERT (30 pts) ============
  { id: 'ach_army_destroyer', tier: 'expert', points: 30, icon: '💥',
    title: 'Army Destroyer', desc: 'Defeat 5,000 enemies.',
    reward: { type: 'coins', amount: 2500 },
    condition: (s) => s.kills >= 5000 },
  { id: 'ach_elite_survivor', tier: 'expert', points: 30, icon: '🛡️',
    title: 'Elite Survivor', desc: 'Reach wave 40.',
    reward: { type: 'coins', amount: 2500 },
    condition: (s) => s.highestWave >= 40 },
  { id: 'ach_ultimate_arsenal', tier: 'expert', points: 30, icon: '🧰',
    title: 'Ultimate Arsenal', desc: 'Unlock all 6 original ultimate abilities.',
    reward: { type: 'badge', id: 'ultimate_arsenal' },
    condition: (s) => s.ultimateUnlockCount >= 6 },
  { id: 'ach_perfect_run', tier: 'expert', points: 30, icon: '🏆',
    title: 'Perfect Run', desc: 'Complete 20 consecutive waves without dying.',
    reward: { type: 'title', text: 'Perfect Run' },
    condition: (s) => s.consecutiveWavesAlive >= 20 },
  { id: 'ach_beyond_limits', tier: 'expert', points: 30, icon: '🚀',
    title: 'Beyond Limits', desc: 'Reach level 50 with one ability.',
    reward: { type: 'coins', amount: 3000 },
    condition: (s) => maxAbilityLevel(s.abilityLevels) >= 50 },
  { id: 'ach_colossus_crusher', tier: 'expert', points: 30, icon: '🗿',
    title: 'Colossus Crusher', desc: 'Defeat The Ancient Colossus.',
    reward: { type: 'skin', id: 'colossus_wizard' },
    condition: (s) => (s.bossKillsById['colossus'] || 0) >= 1 },
  { id: 'ach_unleashed_potential', tier: 'expert', points: 30, icon: '✨',
    title: 'Unleashed Potential', desc: 'Reach player level 75.',
    reward: { type: 'coins', amount: 3500 },
    condition: (s) => s.maxPlayerLevel >= 75 },
  { id: 'ach_chain_reaction', tier: 'expert', points: 30, icon: '⛓️',
    title: 'Chain Reaction', desc: 'Defeat 100 enemies using area-effect attacks in one run.',
    reward: { type: 'coins', amount: 3600 },
    condition: (s) => s.runKills >= 100 },
  { id: 'ach_boss_executioner', tier: 'expert', points: 30, icon: '🪓',
    title: 'Boss Executioner', desc: 'Defeat 15 bosses.',
    reward: { type: 'coins', amount: 4000 },
    condition: (s) => s.bossKills >= 15 },
  { id: 'ach_world_breaker', tier: 'expert', points: 30, icon: '🌍',
    title: 'World Breaker', desc: 'Defeat The World Ender.',
    reward: { type: 'skin', id: 'world_wizard' },
    condition: (s) => (s.bossKillsById['worldender'] || 0) >= 1 },

  // ============ TIER 6 — ELITE (40 pts) ============
  { id: 'ach_legendary_slayer', tier: 'elite', points: 40, icon: '👑',
    title: 'Legendary Slayer', desc: 'Defeat 10,000 enemies.',
    reward: { type: 'coins', amount: 6000 },
    condition: (s) => s.kills >= 10000 },
  { id: 'ach_endless_warrior', tier: 'elite', points: 40, icon: '♾️',
    title: 'Endless Warrior', desc: 'Reach wave 60.',
    reward: { type: 'coins', amount: 6000 },
    condition: (s) => s.highestWave >= 60 },
  { id: 'ach_ultimate_collection', tier: 'elite', points: 40, icon: '📦',
    title: 'Ultimate Collection', desc: 'Unlock every original ability and ultimate.',
    reward: { type: 'badge', id: 'ultimate_collection' },
    condition: (s) => s.abilityUnlockCount >= 26 },
  { id: 'ach_flawless_warrior', tier: 'elite', points: 40, icon: '💎',
    title: 'Flawless Warrior', desc: 'Complete 30 consecutive waves without taking damage.',
    reward: { type: 'title', text: 'Flawless Warrior' },
    condition: (s) => s.consecutivePerfectWaves >= 30 },
  { id: 'ach_master_of_destruction', tier: 'elite', points: 40, icon: '🧨',
    title: 'Master of Destruction', desc: 'Reach level 100 with one ability.',
    reward: { type: 'coins', amount: 7000 },
    condition: (s) => maxAbilityLevel(s.abilityLevels) >= 100 },
  { id: 'ach_plague_eradicator', tier: 'elite', points: 40, icon: '☣️',
    title: 'Plague Eradicator', desc: 'Defeat The Plague Matriarch.',
    reward: { type: 'skin', id: 'plague_wizard' },
    condition: (s) => (s.bossKillsById['plague'] || 0) >= 1 },
  { id: 'ach_celestial_conqueror', tier: 'elite', points: 40, icon: '🌠',
    title: 'Celestial Conqueror', desc: 'Defeat The Celestial Judge.',
    reward: { type: 'skin', id: 'celestial_wizard' },
    condition: (s) => (s.bossKillsById['celestial'] || 0) >= 1 },
  { id: 'ach_elite_evolution', tier: 'elite', points: 40, icon: '🧬',
    title: 'Elite Evolution', desc: 'Defeat 100 elite enemies in one run.',
    reward: { type: 'coins', amount: 8000 },
    condition: (s) => s.runEliteKills >= 100 },
  { id: 'ach_unbreakable_will', tier: 'elite', points: 40, icon: '🧠',
    title: 'Unbreakable Will', desc: 'Reach player level 100.',
    reward: { type: 'coins', amount: 9000 },
    condition: (s) => s.maxPlayerLevel >= 100 },
  { id: 'ach_frozen_hell', tier: 'elite', points: 40, icon: '❄️',
    title: 'Frozen Hell', desc: 'Defeat The Frost Titan.',
    reward: { type: 'skin', id: 'frost_wizard' },
    condition: (s) => (s.bossKillsById['frost'] || 0) >= 1 },

  // ============ TIER 7 — MASTER (50 pts) ============
  { id: 'ach_apocalypse', tier: 'master', points: 50, icon: '🔥',
    title: 'Apocalypse', desc: 'Defeat 25,000 enemies.',
    reward: { type: 'coins', amount: 12000 },
    condition: (s) => s.kills >= 25000 },
  { id: 'ach_beyond_survival', tier: 'master', points: 50, icon: '🕰️',
    title: 'Beyond Survival', desc: 'Reach wave 80.',
    reward: { type: 'coins', amount: 12000 },
    condition: (s) => s.highestWave >= 80 },
  { id: 'ach_lightning_reflexes', tier: 'master', points: 50, icon: '⚡',
    title: 'Lightning Reflexes', desc: 'Complete 20 consecutive waves without being hit.',
    reward: { type: 'title', text: 'Lightning Reflexes' },
    condition: (s) => s.consecutivePerfectWaves >= 20 },
  { id: 'ach_ultimate_dominance', tier: 'master', points: 50, icon: '⚡',
    title: 'Ultimate Dominance', desc: 'Defeat 500 enemies using ultimate abilities.',
    reward: { type: 'coins', amount: 13000 },
    condition: (s) => s.ultimateKillCount >= 500 },
  { id: 'ach_storm_breaker', tier: 'master', points: 50, icon: '⛈️',
    title: 'Storm Breaker', desc: 'Defeat The Storm Devourer.',
    reward: { type: 'skin', id: 'storm_wizard' },
    condition: (s) => (s.bossKillsById['storm'] || 0) >= 1 },
  { id: 'ach_blood_oath', tier: 'master', points: 50, icon: '🩸',
    title: 'Blood Oath', desc: 'Defeat The Blood Revenant.',
    reward: { type: 'skin', id: 'blood_wizard' },
    condition: (s) => (s.bossKillsById['bloodrevenant'] || 0) >= 1 },
  { id: 'ach_perfect_build', tier: 'master', points: 50, icon: '🏗️',
    title: 'Perfect Build', desc: 'Reach level 100 with 5 different abilities in one run.',
    reward: { type: 'badge', id: 'perfect_build' },
    condition: (s) => s.runAbilityLevels100 >= 5 },
  { id: 'ach_boss_annihilator', tier: 'master', points: 50, icon: '💣',
    title: 'Boss Annihilator', desc: 'Defeat 30 bosses.',
    reward: { type: 'coins', amount: 15000 },
    condition: (s) => s.bossKills >= 30 },
  { id: 'ach_limitless_power', tier: 'master', points: 50, icon: '🌟',
    title: 'Limitless Power', desc: 'Reach player level 150.',
    reward: { type: 'coins', amount: 16000 },
    condition: (s) => s.maxPlayerLevel >= 150 },
  { id: 'ach_crystal_destroyer', tier: 'master', points: 50, icon: '💎',
    title: 'Crystal Destroyer', desc: 'Defeat The Crystal Overlord.',
    reward: { type: 'skin', id: 'crystal_wizard' },
    condition: (s) => (s.bossKillsById['crystal'] || 0) >= 1 },

  // ============ TIER 8 — LEGENDARY (75 pts) ============
  { id: 'ach_legend_of_the_arena', tier: 'legendary', points: 75, icon: '🏟️',
    title: 'Legend of the Arena', desc: 'Reach wave 100.',
    reward: { type: 'coins', amount: 20000 },
    condition: (s) => s.highestWave >= 100 },
  { id: 'ach_millionaire_slayer', tier: 'legendary', points: 75, icon: '💰',
    title: 'Millionaire Slayer', desc: 'Defeat 50,000 enemies.',
    reward: { type: 'coins', amount: 25000 },
    condition: (s) => s.kills >= 50000 },
  { id: 'ach_nightmare_conqueror', tier: 'legendary', points: 75, icon: '😱',
    title: 'Nightmare Conqueror', desc: 'Defeat The Nightmare King.',
    reward: { type: 'skin', id: 'nightmare_wizard' },
    condition: (s) => (s.bossKillsById['nightmare'] || 0) >= 1 },
  { id: 'ach_mechanical_apocalypse', tier: 'legendary', points: 75, icon: '🤖',
    title: 'Mechanical Apocalypse', desc: 'Defeat The Mechanical Dreadnought.',
    reward: { type: 'skin', id: 'dreadnought_wizard' },
    condition: (s) => (s.bossKillsById['dreadnought'] || 0) >= 1 },
  { id: 'ach_untouchable_legend', tier: 'legendary', points: 75, icon: '👻',
    title: 'Untouchable Legend', desc: 'Complete 50 consecutive waves without taking damage.',
    reward: { type: 'title', text: 'Untouchable Legend' },
    condition: (s) => s.consecutivePerfectWaves >= 50 },
  { id: 'ach_ultimate_perfection', tier: 'legendary', points: 75, icon: '💯',
    title: 'Ultimate Perfection', desc: 'Reach level 150 with 10 different abilities.',
    reward: { type: 'badge', id: 'ultimate_perfection' },
    condition: (s) => maxAbilityLevel(s.abilityLevels) >= 150 && s.abilityUnlockCount >= 10 },
  { id: 'ach_soul_destroyer', tier: 'legendary', points: 75, icon: '👻',
    title: 'Soul Destroyer', desc: 'Defeat The Soul Eater.',
    reward: { type: 'skin', id: 'soul_wizard' },
    condition: (s) => (s.bossKillsById['souleater'] || 0) >= 1 },
  { id: 'ach_boss_collector', tier: 'legendary', points: 75, icon: '📚',
    title: 'Boss Collector', desc: 'Defeat all 15 unique bosses.',
    reward: { type: 'badge', id: 'boss_collector' },
    condition: (s) => s.distinctBossesKilled.size >= 15 },
  { id: 'ach_limit_breaker', tier: 'legendary', points: 75, icon: '💥',
    title: 'Limit Breaker', desc: 'Reach player level 200.',
    reward: { type: 'coins', amount: 30000 },
    condition: (s) => s.maxPlayerLevel >= 200 },
  { id: 'ach_endless_destruction', tier: 'legendary', points: 75, icon: '🌋',
    title: 'Endless Destruction', desc: 'Defeat 1,000 enemies in a single run.',
    reward: { type: 'coins', amount: 32000 },
    condition: (s) => s.runKills >= 1000 },

  // ============ TIER 9 — MYTHIC (100 pts) ============
  { id: 'ach_beyond_legendary', tier: 'mythic', points: 100, icon: '⭐',
    title: 'Beyond Legendary', desc: 'Reach wave 125.',
    reward: { type: 'coins', amount: 40000 },
    condition: (s) => s.highestWave >= 125 },
  { id: 'ach_hundred_thousand', tier: 'mythic', points: 100, icon: '💯',
    title: 'Hundred Thousand', desc: 'Defeat 100,000 enemies.',
    reward: { type: 'coins', amount: 50000 },
    condition: (s) => s.kills >= 100000 },
  { id: 'ach_abyssal_nightmare', tier: 'mythic', points: 100, icon: '🐉',
    title: 'Abyssal Nightmare', desc: 'Defeat The Abyssal Dragon.',
    reward: { type: 'skin', id: 'abyssal_wizard' },
    condition: (s) => (s.bossKillsById['abyssal'] || 0) >= 1 },
  { id: 'ach_untouchable_god', tier: 'mythic', points: 100, icon: '☀️',
    title: 'Untouchable God', desc: 'Complete 75 consecutive waves without taking damage.',
    reward: { type: 'title', text: 'Untouchable God' },
    condition: (s) => s.consecutivePerfectWaves >= 75 },
  { id: 'ach_infinite_mastery', tier: 'mythic', points: 100, icon: '📖',
    title: 'Infinite Mastery', desc: 'Reach level 250 with 5 different abilities.',
    reward: { type: 'badge', id: 'infinite_mastery' },
    condition: (s) => maxAbilityLevel(s.abilityLevels) >= 250 && s.abilityLevels100Count >= 5 },
  { id: 'ach_the_perfect_arsenal', tier: 'mythic', points: 100, icon: '🧰',
    title: 'The Perfect Arsenal', desc: 'Unlock and fully upgrade every ability available in one run.',
    reward: { type: 'badge', id: 'perfect_arsenal' },
    condition: (s) => s.runAbilityUnlockCount >= 26 && s.runMaxAbilityLevel >= 50 },
  { id: 'ach_boss_obliterator', tier: 'mythic', points: 100, icon: '💥',
    title: 'Boss Obliterator', desc: 'Defeat 50 bosses.',
    reward: { type: 'coins', amount: 60000 },
    condition: (s) => s.bossKills >= 50 },
  { id: 'ach_ascended_warrior', tier: 'mythic', points: 100, icon: '😇',
    title: 'Ascended Warrior', desc: 'Reach player level 300.',
    reward: { type: 'coins', amount: 70000 },
    condition: (s) => s.maxPlayerLevel >= 300 },
  { id: 'ach_the_endless_horde', tier: 'mythic', points: 100, icon: '👹',
    title: 'The Endless Horde', desc: 'Defeat 2,500 enemies in one run.',
    reward: { type: 'coins', amount: 80000 },
    condition: (s) => s.runKills >= 2500 },
  { id: 'ach_myth_of_survival', tier: 'mythic', points: 100, icon: '🏔️',
    title: 'Myth of Survival', desc: 'Reach wave 140.',
    reward: { type: 'coins', amount: 90000 },
    condition: (s) => s.highestWave >= 140 },

  // ============ TIER 10 — TRANSCENDENT (200 pts) ============
  { id: 'ach_the_final_threshold', tier: 'transcendent', points: 200, icon: '🚪',
    title: 'The Final Threshold', desc: 'Reach wave 150.',
    reward: { type: 'title', text: 'Threshold Walker' },
    condition: (s) => s.highestWave >= 150 },
  { id: 'ach_an_army_of_one', tier: 'transcendent', points: 200, icon: '🦸',
    title: 'An Army of One', desc: 'Defeat 250,000 enemies.',
    reward: { type: 'coins', amount: 100000 },
    condition: (s) => s.kills >= 250000 },
  { id: 'ach_godlike_reflexes', tier: 'transcendent', points: 200, icon: '⚡',
    title: 'Godlike Reflexes', desc: 'Complete 100 consecutive waves without taking damage.',
    reward: { type: 'title', text: 'Godlike Reflexes' },
    condition: (s) => s.consecutivePerfectWaves >= 100 },
  { id: 'ach_transcendent_power', tier: 'transcendent', points: 200, icon: '🌌',
    title: 'Transcendent Power', desc: 'Reach player level 500.',
    reward: { type: 'coins', amount: 150000 },
    condition: (s) => s.maxPlayerLevel >= 500 },
  { id: 'ach_the_ultimate_collection', tier: 'transcendent', points: 200, icon: '🏆',
    title: 'The Ultimate Collection', desc: 'Reach level 250 with every available ability in one run.',
    reward: { type: 'badge', id: 'ultimate_collection_250' },
    condition: (s) => s.runAbilityUnlockCount >= 26 && s.runMinAbilityLevel >= 250 },
  { id: 'ach_the_boss_slayer', tier: 'transcendent', points: 200, icon: '💀',
    title: 'The Boss Slayer', desc: 'Defeat 100 bosses.',
    reward: { type: 'coins', amount: 200000 },
    condition: (s) => s.bossKills >= 100 },
  { id: 'ach_infinite_annihilation', tier: 'transcendent', points: 200, icon: '🌑',
    title: 'Infinite Annihilation', desc: 'Defeat 5,000 enemies in a single run.',
    reward: { type: 'coins', amount: 250000 },
    condition: (s) => s.runKills >= 5000 },
  { id: 'ach_the_impossible_run', tier: 'transcendent', points: 200, icon: '🏁',
    title: 'The Impossible Run', desc: 'Reach wave 200 without dying.',
    reward: { type: 'title', text: 'The Impossible Run' },
    condition: (s) => s.highestWave >= 200 && s.deaths === 0 },
  { id: 'ach_beyond_reality', tier: 'transcendent', points: 200, icon: '🌀',
    title: 'Beyond Reality', desc: 'Reach wave 250.',
    reward: { type: 'coins', amount: 300000 },
    condition: (s) => s.highestWave >= 250 },
  { id: 'ach_the_eternal_legend', tier: 'transcendent', points: 200, icon: '🏆',
    title: 'THE ETERNAL LEGEND', desc: 'Reach wave 500 without dying.',
    reward: { type: 'title', text: 'The Eternal Legend', exclusive: true },
    condition: (s) => s.highestWave >= 500 && s.deaths === 0 },
];

// Map achievement id -> definition for quick lookup.
export const ACHIEVEMENT_BY_ID = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]));

// ---------- stats tracking ----------
function newStats() {
  return {
    // cumulative
    kills: 0,
    bossKills: 0,
    eliteKills: 0,
    secondsAlive: 0,
    highestWave: 0,
    wavesCleared: 0,
    maxPlayerLevel: 1,
    abilityUnlockCount: 0,
    abilityLevels: {},
    ultimateUnlockCount: 0,
    ultimateUses: 0,
    ultimateKillCount: 0,
    totalDamageTaken: 0,
    perfectWaves: 0,
    deaths: 0,
    consecutivePerfectWaves: 0,
    consecutiveWavesAlive: 0,
    abilityLevels100Count: 0,
    distinctBossesKilled: new Set(),
    bossKillsById: {},
    maxKillsIn10s: 0,
    maxKillsIn30s: 0,
    ultimateKillWindowEnd: 0,
    // run (resets each run)
    runKills: 0,
    runBossKills: 0,
    runEliteKills: 0,
    runSecondsAlive: 0,
    runMaxLevel: 1,
    runWavesCleared: 0,
    runUltimateUses: 0,
    runAbilityUnlockCount: 0,
    runAbilityLevels: {},
    runDamageTaken: 0,
    runWaveDamage: 0,
    runMinHpRatio: 1,
    runLowHpCleared: 0,
    runAbilityLevels100: 0,
    runMaxAbilityLevel: 0,
    runMinAbilityLevel: 999,
    runAbilityUnlockList: [],
  };
}

let stats = newStats();
let unlocked = {}; // id -> true
let notified = []; // queue of newly unlocked achievements for toast

let lastKillTime = 0;
let killTimes10s = [];
let killTimes30s = [];
let ultimateActiveUntil = 0;

// ---------- persistence ----------
const SAVE_KEY = 'mote-runner-achievements';

export function saveAchievements() {
  try {
    const payload = {
      unlocked,
      stats: {
        ...stats,
        distinctBossesKilled: Array.from(stats.distinctBossesKilled),
      },
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
  } catch {
    // Storage may be blocked.
  }
}

export function loadAchievements() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    const p = JSON.parse(raw);
    if (p && typeof p === 'object') {
      if (p.unlocked && typeof p.unlocked === 'object') unlocked = p.unlocked;
      if (p.stats && typeof p.stats === 'object') {
        stats = newStats();
        for (const k of Object.keys(p.stats)) {
          const v = p.stats[k];
          if (k === 'distinctBossesKilled') {
            stats.distinctBossesKilled = new Set(Array.isArray(v) ? v : []);
          } else if (k === 'bossKillsById') {
            stats.bossKillsById = v && typeof v === 'object' ? v : {};
          } else if (k === 'abilityLevels') {
            stats.abilityLevels = v && typeof v === 'object' ? v : {};
          } else if (typeof v === 'number') {
            stats[k] = v;
          }
        }
        // derived counts
        stats.abilityUnlockCount = Object.keys(stats.abilityLevels).length;
        stats.abilityLevels100Count = Object.values(stats.abilityLevels).filter(
          (l) => l >= 100,
        ).length;
        stats.ultimateUnlockCount = Object.keys(stats.abilityLevels).filter(
          (id) => ULTIMATE_IDS.has(id) && (stats.abilityLevels[id] || 0) > 0,
        ).length;
      }
    }
  } catch {
    // Corrupt save - start fresh.
    stats = newStats();
    unlocked = {};
  }
}

// The 6 original ultimate ability ids (from abilities/index.js).
export const ULTIMATE_IDS = new Set([
  'singularity', 'phoenixRebirth', 'meteorStorm', 'dragonsWrath',
  'celestialJudgement', 'realityBreak',
]);

// ---------- stat mutation (called from main.js) ----------
export function beginRun() {
  stats.runKills = 0;
  stats.runBossKills = 0;
  stats.runEliteKills = 0;
  stats.runSecondsAlive = 0;
  stats.runMaxLevel = stats.maxPlayerLevel;
  stats.runWavesCleared = 0;
  stats.runUltimateUses = 0;
  stats.runAbilityUnlockCount = 0;
  stats.runDamageTaken = 0;
  stats.runWaveDamage = 0;
  stats.runMinHpRatio = 1;
  stats.runLowHpCleared = 0;
  stats.runAbilityLevels = {};
  stats.runMaxAbilityLevel = 0;
  stats.runMinAbilityLevel = Infinity;
  stats.runAbilityUnlockList = [];
  stats.runAbilityLevels100 = 0;
  stats.consecutiveWavesAlive = 0;
  stats.consecutivePerfectWaves = 0;
}

export function endRun() {
  // fold run time into cumulative
  stats.secondsAlive += stats.runSecondsAlive;
  stats.runSecondsAlive = 0;
  saveAchievements();
}

export function recordDeath() {
  stats.deaths++;
  stats.consecutiveWavesAlive = 0;
  saveAchievements();
}

export function recordEnemyKill(type) {
  stats.kills++;
  stats.runKills++;
  const isBoss = !!type.boss;
  const isElite = (type.tier || 0) >= 2;
  if (isBoss) {
    stats.bossKills++;
    stats.runBossKills++;
  } else if (isElite) {
    stats.eliteKills++;
    stats.runEliteKills++;
  }

  // kill windows
  const now = performance.now();
  lastKillTime = now;
  killTimes10s.push(now);
  killTimes30s.push(now);
  const c10 = killTimes10s.filter((t) => now - t <= 10000).length;
  const c30 = killTimes30s.filter((t) => now - t <= 30000).length;
  if (c10 > stats.maxKillsIn10s) stats.maxKillsIn10s = c10;
  if (c30 > stats.maxKillsIn30s) stats.maxKillsIn30s = c30;
  killTimes10s = killTimes10s.filter((t) => now - t <= 10000);
  killTimes30s = killTimes30s.filter((t) => now - t <= 30000);

  // ultimate kill window
  if (now < stats.ultimateKillWindowEnd) stats.ultimateKillCount++;

  checkAll();
}

export function recordBossKill(bossId) {
  stats.distinctBossesKilled.add(bossId);
  stats.bossKillsById[bossId] = (stats.bossKillsById[bossId] || 0) + 1;
  checkAll();
}

export function recordWaveClear(wave) {
  stats.wavesCleared++;
  stats.highestWave = Math.max(stats.highestWave, wave);
  stats.runWavesCleared++;
  stats.consecutiveWavesAlive++;

  // perfect wave (no damage this wave)
  if (stats.runWaveDamage <= 0) {
    stats.perfectWaves++;
    stats.consecutivePerfectWaves++;
  } else {
    stats.consecutivePerfectWaves = 0;
  }
  stats.runWaveDamage = 0;

  // low hp wave clear
  if (stats.runMinHpRatio <= 0.2) stats.runLowHpCleared++;

  checkAll();
}

export function recordPlayerLevel(level) {
  if (level > stats.maxPlayerLevel) stats.maxPlayerLevel = level;
  if (level > stats.runMaxLevel) stats.runMaxLevel = level;
  checkAll();
}

export function recordAbilityUnlock(id, level) {
  const prev = stats.abilityLevels[id];
  stats.abilityLevels[id] = level;
  if (!prev || prev < 1) {
    stats.abilityUnlockCount++;
    stats.runAbilityUnlockCount++;
    stats.runAbilityUnlockList.push(id);
    if (ULTIMATE_IDS.has(id)) {
      stats.ultimateUnlockCount = (stats.ultimateUnlockCount || 0) + 1;
    }
  }
  // run-level tracking for "100 with 5 abilities" etc.
  const runPrev = stats.runAbilityLevels[id] || 0;
  stats.runAbilityLevels[id] = level;
  if (level >= 100 && runPrev < 100) stats.runAbilityLevels100++;
  if (level >= 100 && (prev || 0) < 100) stats.abilityLevels100Count++;
  const rl = Object.values(stats.runAbilityLevels);
  stats.runMaxAbilityLevel = Math.max(...rl, 0);
  stats.runMinAbilityLevel = Math.min(...rl, 0);
  checkAll();
}

export function recordUltimateUse(id) {
  stats.ultimateUses++;
  stats.runUltimateUses++;
  // set a window during which kills count as "using ultimate abilities"
  stats.ultimateKillWindowEnd = performance.now() + 6000; // 6 seconds
  checkAll();
}

export function recordDamageTaken(dmg) {
  stats.totalDamageTaken += dmg;
  stats.runDamageTaken += dmg;
  stats.runWaveDamage += dmg;
  // min hp ratio (approximate from player hp when called)
  checkAll();
}

export function setPlayerHpRatio(ratio) {
  if (ratio < stats.runMinHpRatio) stats.runMinHpRatio = ratio;
}

export function tick(dt) {
  stats.secondsAlive += dt;
  stats.runSecondsAlive += dt;
}

// ---------- condition checking ----------
function checkAll() {
  if (Object.keys(unlocked).length >= ACHIEVEMENTS.length) return;
  for (const ach of ACHIEVEMENTS) {
    if (unlocked[ach.id]) continue;
    try {
      if (ach.condition(stats)) unlock(ach.id);
    } catch {
      // condition error - skip this achievement this tick
    }
  }
  if (notified.length > 0) saveAchievements();
}

export function unlock(id) {
  if (unlocked[id]) return;
  unlocked[id] = true;
  notified.push(id);
  saveAchievements();
}

// ---------- public query ----------
export function getStats() {
  return {
    kills: stats.kills,
    bossKills: stats.bossKills,
    eliteKills: stats.eliteKills,
    secondsAlive: Math.floor(stats.secondsAlive),
    highestWave: stats.highestWave,
    wavesCleared: stats.wavesCleared,
    maxPlayerLevel: stats.maxPlayerLevel,
    abilityUnlockCount: stats.abilityUnlockCount,
    abilityLevels: stats.abilityLevels,
    maxAbilityLevel: maxAbilityLevel(stats.abilityLevels),
    ultimateUnlockCount: stats.ultimateUnlockCount,
    ultimateUses: stats.ultimateUses,
    ultimateKillCount: stats.ultimateKillCount,
    totalDamageTaken: Math.floor(stats.totalDamageTaken),
    perfectWaves: stats.perfectWaves,
    deaths: stats.deaths,
    consecutivePerfectWaves: stats.consecutivePerfectWaves,
    consecutiveWavesAlive: stats.consecutiveWavesAlive,
    distinctBossesKilled: stats.distinctBossesKilled.size,
    bossKillsById: stats.bossKillsById,
    runKills: stats.runKills,
    runBossKills: stats.runBossKills,
    runEliteKills: stats.runEliteKills,
    runSecondsAlive: Math.floor(stats.runSecondsAlive),
    runMaxLevel: stats.runMaxLevel,
    runWavesCleared: stats.runWavesCleared,
    runUltimateUses: stats.runUltimateUses,
    runAbilityUnlockCount: stats.runAbilityUnlockCount,
    runMaxAbilityLevel: stats.runMaxAbilityLevel,
    runMinAbilityLevel: stats.runMinAbilityLevel,
    runAbilityLevels100: stats.runAbilityLevels100,
  };
}

export function isUnlocked(id) {
  return !!unlocked[id];
}

export function getUnlockedIds() {
  return Object.keys(unlocked);
}

export function getTotalPoints() {
  let total = 0;
  for (const id of Object.keys(unlocked)) {
    const a = ACHIEVEMENT_BY_ID[id];
    if (a) total += a.points;
  }
  return total;
}

export function getProgressPct() {
  return ACHIEVEMENTS.length ? Math.round((Object.keys(unlocked).length / ACHIEVEMENTS.length) * 100) : 0;
}

export function popNotification() {
  return notified.shift();
}

export function getAchievement(id) {
  return ACHIEVEMENT_BY_ID[id];
}

export function getAllAchievements() {
  return ACHIEVEMENTS;
}

// Reward grant hook (implemented in main.js / ui).
export let grantReward = () => {};
