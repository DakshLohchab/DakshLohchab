import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';

type StackFilter = 'all' | 'hdl' | 'threeD' | 'robotics';

interface ToolItem {
  name: string;
  category: StackFilter;
  categoryLabel: string;
  focus: string;
}

const PILLARS = [
  {
    index: '01',
    title: 'The VLSI Engineer',
    summary:
      'Designing digital IC architectures, RTL pipelines in Verilog and SystemVerilog, and timing-closed hardware blocks from schematic to silicon.',
    meta: 'Digital Logic · Synthesis · Verification',
  },
  {
    index: '02',
    title: 'The Robotics Builder',
    summary:
      'Developing autonomous robotic systems, kinematic control loops, sensor-fusion nodes, and hardware-in-the-loop test benches.',
    meta: 'Kinematics · ROS 2 · Autonomous Control',
  },
  {
    index: '03',
    title: 'The 3D Hardware Visualizer',
    summary:
      'Building real-time Three.js and WebGL digital twins, spatial shaders, and interactive 3D hardware simulations.',
    meta: 'Three.js · WebGL · Blender',
  },
  {
    index: '04',
    title: 'The Open-Source Learner',
    summary:
      'Sharing engineering architectures, simulation tooling, and reproducible hardware-software workflows with the global builder community.',
    meta: 'Open Hardware · Documentation · Collaboration',
  },
];

const COMPETENCIES = [
  {
    title: 'VLSI & Digital Architecture',
    detail: 'RTL design, circuit simulation, HDL verification, and low-power digital logic.',
    metrics: 'Verilog · SystemVerilog · Static Timing',
  },
  {
    title: 'Robotics & Mechatronics',
    detail: 'Autonomous navigation, closed-loop actuation, sensor integration, and physics simulation.',
    metrics: 'ROS 2 · Gazebo · Control Theory',
  },
  {
    title: '3D Graphics & Spatial Visualization',
    detail: 'Interactive WebGL hardware inspection, exploded 3D assemblies, and real-time procedural shaders.',
    metrics: 'Three.js · WebGL · Blender',
  },
  {
    title: 'Embedded & Firmware Systems',
    detail: 'Microcontrollers, bare-metal C/C++, real-time scheduling, and IoT edge telemetry.',
    metrics: 'C / C++ · Arduino · Linux',
  },
];

const TOOLS: ToolItem[] = [
  { name: 'Verilog', category: 'hdl', categoryLabel: 'HDL & Systems', focus: 'RTL Synthesis & Simulation' },
  { name: 'SystemVerilog', category: 'hdl', categoryLabel: 'HDL & Systems', focus: 'Functional Verification' },
  { name: 'C / C++', category: 'hdl', categoryLabel: 'HDL & Systems', focus: 'Bare-Metal & Real-Time Firmware' },
  { name: 'Python', category: 'hdl', categoryLabel: 'HDL & Systems', focus: 'Automation & Control Scripting' },
  { name: 'Three.js', category: 'threeD', categoryLabel: '3D & Simulation', focus: 'Real-Time WebGL Hardware Twins' },
  { name: 'WebGL / GLSL', category: 'threeD', categoryLabel: '3D & Simulation', focus: 'Procedural Shaders & PBR Scenes' },
  { name: 'Blender', category: 'threeD', categoryLabel: '3D & Simulation', focus: '3D Asset & Assembly Rendering' },
  { name: 'ROS 2', category: 'robotics', categoryLabel: 'Robotics & OS', focus: 'Autonomous Middleware & Nodes' },
  { name: 'Arduino', category: 'robotics', categoryLabel: 'Robotics & OS', focus: 'Microcontroller Prototyping' },
  { name: 'Linux & Git', category: 'robotics', categoryLabel: 'Robotics & OS', focus: 'Embedded OS & Version Control' },
];

const PIPELINE_STAGES = [
  { step: '01', label: 'Curiosity', desc: 'Hardware problem framing' },
  { step: '02', label: 'RTL & 3D Modeling', desc: 'HDL & spatial modeling' },
  { step: '03', label: 'Simulation', desc: 'Waveform & physics checks' },
  { step: '04', label: 'Hardware Build', desc: 'Silicon & actuator assembly' },
  { step: '05', label: 'Real Impact', desc: 'Deployed autonomous systems' },
];

export function HeroHeader() {
  return (
    <section id="top" className="mx-auto max-w-[1200px] px-6 pt-12 pb-10 lg:pt-16 lg:pb-12">
      <div className="grid gap-8 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-8">
          <p className="text-sm font-medium text-[#00D9FF]">
            VLSI Engineer · Robotics Builder · 3D Hardware Designer
          </p>
          <h1
            className="mt-3 font-display text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-[3.5rem] lg:leading-[1.08]"
            style={{ textWrap: 'balance' }}
          >
            Engineering silicon physics, autonomous robotics, and 3D hardware systems.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-300">
            Interactive portfolio and upgraded GitHub README workbench for Daksh Lohchab. Inspect the live 3D VLSI die &amp; robotic prober below, explore the toolchain, and customize or copy the animated README source.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 lg:col-span-4 lg:justify-end">
          <a
            href="#readme-studio"
            className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#11161F] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:border-[#00D9FF]/60 hover:text-[#00D9FF] whitespace-nowrap shrink-0"
          >
            <span>Open README Studio</span>
          </a>
          <a
            href="https://github.com/DakshLohchab?tab=repositories"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-4 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:border-white/25 hover:text-white whitespace-nowrap shrink-0"
          >
            <span>GitHub Profile</span>
            <ArrowUpRight className="h-4 w-4" />
          </a>
        </div>
      </div>
    </section>
  );
}

export function ProfileSections() {
  const [filter, setFilter] = useState<StackFilter>('all');

  const visibleTools =
    filter === 'all' ? TOOLS : TOOLS.filter((item) => item.category === filter);

  return (
    <div className="mx-auto max-w-[1200px] px-6">
      {/* 01. Engineering Pillars */}
      <section id="expertise" className="py-16 lg:py-20">
        <div className="mb-10 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-medium tracking-wide text-[#00D9FF]">
              01. Engineering Focus
            </p>
            <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              From transistor-level logic to autonomous motion
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-slate-400">
            Four interconnected disciplines bridging silicon engineering, embedded software, and 3D hardware simulation.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {PILLARS.map((pillar) => (
            <article
              key={pillar.index}
              className="group rounded-xl border border-white/8 bg-[#10141C] p-6 transition-transform duration-200 hover:-translate-y-0.5 hover:border-white/15"
            >
              <div className="flex items-baseline justify-between gap-4">
                <span className="font-mono text-xs font-medium text-[#00D9FF] tabular-nums">
                  {pillar.index}
                </span>
                <span className="text-xs text-slate-400">{pillar.meta}</span>
              </div>
              <h3 className="mt-3 font-display text-xl font-semibold text-white">
                {pillar.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                {pillar.summary}
              </p>
            </article>
          ))}
        </div>
      </section>

      <hr className="border-white/8" />

      {/* 02. Animated Engineering Pipeline & Competencies */}
      <section className="py-16 lg:py-20">
        <div className="mb-10">
          <p className="text-xs font-medium tracking-wide text-[#00D9FF]">
            02. Workflow &amp; Competencies
          </p>
          <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Concept to silicon &amp; physical prototype
          </h2>
        </div>

        {/* Animated Signal Pipeline */}
        <div className="relative overflow-hidden rounded-xl border border-white/8 bg-[#0E1219] p-6 sm:p-8">
          <div className="relative hidden md:block">
            <div className="absolute top-4 right-10 left-10 h-px bg-white/10" />
            <div className="animate-signal-sweep absolute top-[15px] left-10 h-[3px] w-28 rounded-full bg-[#00D9FF]" />
          </div>

          <div className="relative grid gap-6 md:grid-cols-5">
            {PIPELINE_STAGES.map((stage) => (
              <div key={stage.step} className="flex flex-col">
                <div className="flex items-center gap-3 md:flex-col md:items-start">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#00D9FF]/40 bg-[#090B0F] font-mono text-xs font-semibold text-[#00D9FF] tabular-nums">
                    {stage.step}
                  </div>
                  <h3 className="font-display text-base font-semibold text-white md:mt-3">
                    {stage.label}
                  </h3>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  {stage.desc}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* 4 Core Competencies */}
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {COMPETENCIES.map((item) => (
            <div
              key={item.title}
              className="rounded-xl border border-white/8 bg-[#10141C] p-5"
            >
              <h3 className="font-display text-base font-semibold text-white">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                {item.detail}
              </p>
              <p className="mt-4 font-mono text-xs text-slate-400">
                {item.metrics}
              </p>
            </div>
          ))}
        </div>
      </section>

      <hr className="border-white/8" />

      {/* 03. Tech Stack & 3D Tooling */}
      <section id="stack" className="py-16 lg:py-20">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-medium tracking-wide text-[#00D9FF]">
              03. Tech Stack &amp; 3D Tools
            </p>
            <h2 className="mt-2 font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              Languages, 3D graphics, and simulation engines
            </h2>
          </div>

          {/* Functional Segmented Filter Controls */}
          <div
            role="tablist"
            aria-label="Filter tools by discipline"
            className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-white/8 bg-[#10141C] p-1"
          >
            {[
              { id: 'all', label: 'All Tools' },
              { id: 'hdl', label: 'HDL & Systems' },
              { id: 'threeD', label: '3D & Simulation' },
              { id: 'robotics', label: 'Robotics & OS' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={filter === tab.id}
                onClick={() => setFilter(tab.id as StackFilter)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  filter === tab.id
                    ? 'bg-[#00D9FF] text-[#090B0F]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleTools.map((tool) => (
            <div
              key={tool.name}
              className="flex flex-col justify-between rounded-xl border border-white/8 bg-[#10141C] p-5 transition-transform duration-150 hover:-translate-y-0.5 hover:border-white/15"
            >
              <div>
                <div className="text-xs text-slate-400">
                  {tool.categoryLabel}
                </div>
                <h3 className="mt-1.5 font-display text-lg font-semibold text-white">
                  {tool.name}
                </h3>
              </div>
              <p className="mt-3 text-sm text-slate-300">{tool.focus}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
