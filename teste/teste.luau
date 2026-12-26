print("lugar", game.PlaceVersion)
local SSS = game:GetService("ServerScriptService")
local function roda(nome, f) local t = os.clock(); local ok, e = xpcall(f, function(m) return tostring(m) .. " || " .. debug.traceback() end); print(if ok then "OK" else "ERRO", nome, string.format("%.2f s", os.clock() - t), if ok then "" else string.sub(tostring(e), 1, 700)) end
roda("Mundo", function()
	local script = SSS.Servidor:FindFirstChild("Mundo")

-- O mundo: confere o chão que já veio no arquivo do jogo e, quando o Roblox deixa criar malhas, troca as peças simples pelos modelos completos.
-- Fica separado das regras de propósito: se um dos dois parar, o outro continua.
local function anota(t: string) if not workspace:GetAttribute("Falha") then workspace:SetAttribute("Falha", string.sub(t, 1, 300)) end end
game:GetService("ScriptContext").Error:Connect(function(m, _, s) anota((if s then s.Name else "?") .. ": " .. m) end)
workspace:SetAttribute("Mundo", "start")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Comum = require(ReplicatedStorage:WaitForChild("Comum"):WaitForChild("Comum"))
local Chao = require(ReplicatedStorage.Comum:WaitForChild("Chao"))
workspace.Gravity = 34 * Comum.S -- a mesma queda do jogo de celular
workspace:SetAttribute("Mundo", "art")
local Arte = require(script.Parent.Arte)
workspace:SetAttribute("Mundo", "map")
local Mapa = require(script.Parent.Mapa)
workspace:SetAttribute("Mundo", "models")
local Modelos = require(script.Parent.Modelos)
workspace:SetAttribute("Mundo", "build")
-- cada parte por sua conta: se uma falhar, as outras continuam e o motivo aparece na tela de carregar
local function etapa(nome: string, f: () -> ())
	local ok, e = xpcall(f, function(m) return tostring(m) .. " | " .. string.sub(debug.traceback(), 1, 160) end)
	if not ok then workspace:SetAttribute("Falha", nome .. ": " .. string.sub(tostring(e), 1, 300)); warn("[Na Tampa!] " .. nome .. ": " .. tostring(e)) end
end
task.spawn(function()
	etapa("colors", Chao.cores)
	workspace:SetAttribute("Passo", "Shaping the land"); workspace:SetAttribute("Parte", 0.35)
	etapa("land 1", function() Mapa.chao("selva") end) -- com o chão pronto já dá para entrar
	workspace:SetAttribute("Parte", 0.9)
	workspace:SetAttribute("Mapa_selva", true)
	etapa("land 2", function() Mapa.chao("ruinas") end)
	workspace:SetAttribute("Mapa_ruinas", true)
	for _, m in Comum.MAPAS do etapa("scenery " .. m, function() Mapa.monta(m) end) end
	workspace:SetAttribute("Mundo", "ok")
	if not Arte.ligada and not ReplicatedStorage:FindFirstChild("Arte") then workspace:SetAttribute("SemArte", true) end
end)
local prontos = ReplicatedStorage:FindFirstChild("Modelos")
if not (prontos and prontos:GetAttribute("Original")) then -- as armas, a bola e os personagens originais já vêm no arquivo do jogo
	task.spawn(function()
		etapa("ball", Modelos.bola); etapa("weapons", Modelos.armas); etapa("giants", Modelos.gigante)
	end)
	task.spawn(etapa, "bots", Modelos.corpo)
end

end)
roda("Servidor", function()
	local script = SSS.Servidor:FindFirstChild("Servidor")

-- Na Tampa! no Roblox. Liga tudo do lado do servidor.
local Players = game:GetService("Players")
local PhysicsService = game:GetService("PhysicsService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local function passo(n: string) workspace:SetAttribute("Servidor", n) end -- até onde este script chegou, para o dono ver se algo parar
passo("start")
local Rede = Instance.new("Folder"); Rede.Name = "Rede"
local certo = Instance.new("RemoteEvent"); certo.Name = "Certo"; certo.Parent = Rede
local leve = Instance.new("UnreliableRemoteEvent"); leve.Name = "Leve"; leve.Parent = Rede
Rede.Parent = ReplicatedStorage

passo("net")
local Comum = require(ReplicatedStorage:WaitForChild("Comum"):WaitForChild("Comum"))
passo("Mapa")
local Mapa = require(script.Parent.Mapa)
passo("Placar")
local Placar = require(script.Parent.Placar)
passo("Sala")
local Sala = require(script.Parent.Sala)
passo("Torneio")
local Torneio = require(script.Parent.Torneio)

-- ninguém empurra ninguém com o corpo: quem afasta é a regra do jogo
passo("groups")
local comGrupo = pcall(function()
	PhysicsService:RegisterCollisionGroup("Pessoas")
	PhysicsService:CollisionGroupSetCollidable("Pessoas", "Pessoas", false)
end)

-- onde os avatares nascem: na beira da arena da selva, longe do meio
passo("spawn")
local nasce = Instance.new("SpawnLocation")
nasce.Name = "Nasce"; nasce.Anchored = true; nasce.Size = Vector3.new(8, 1, 8); nasce.Position = Vector3.new(0, -0.55, -16.4 * Comum.S); nasce.Transparency = 1; nasce.CanQuery = false; nasce.Neutral = true; nasce.Duration = 0
nasce.Parent = workspace
local function personagem(p: Player, c: Model)
	if comGrupo then
		for _, d in c:GetDescendants() do if d:IsA("BasePart") then d.CollisionGroup = "Pessoas" end end
		c.DescendantAdded:Connect(function(d) if d:IsA("BasePart") then d.CollisionGroup = "Pessoas" end end)
	end
	local h = c:WaitForChild("Humanoid", 10) :: Humanoid?
	if h then
		h.WalkSpeed = 9.6 * Comum.S; h.UseJumpPower = false; h.JumpHeight = 6.6
		h.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None
		h.HealthDisplayType = Enum.HumanoidHealthDisplayType.AlwaysOff
		h.BreakJointsOnDeath = false
		h:SetStateEnabled(Enum.HumanoidStateType.Dead, false)
	end
end
local function chegou(p: Player)
	p:SetAttribute("Onde", "menu"); p:SetAttribute("CPS", 0)
	Sala.mudaPrefs(p, {})
	p.CharacterAdded:Connect(function(c) personagem(p, c) end)
	if p.Character then task.spawn(personagem, p, p.Character) end
	task.spawn(Placar.entra, p)
	task.spawn(function() p:SetAttribute("Dono", Placar.dono(p)) end)
end
Players.PlayerAdded:Connect(chegou)
for _, p in Players:GetPlayers() do task.spawn(chegou, p) end
Players.PlayerRemoving:Connect(function(p) Sala.foi(p); Placar.sai(p) end)

-- ---------------------------------------------------------------- pedidos dos aparelhos, com limite de quantos por segundo
local gasto: { [Player]: { n: number, t: number } } = {}
local function pode(p: Player): boolean
	local g = gasto[p]
	local t = os.clock()
	if not g or t - g.t > 1 then gasto[p] = { n = 1, t = t }; return true end
	g.n += 1
	return g.n < 60
end
Players.PlayerRemoving:Connect(function(p) gasto[p] = nil end)

local function acaoDoDono(p: Player, acao, alvo, extra)
	if not Placar.dono(p) then return end
	if acao == "voto" then Placar.poeVoto(alvo == true); certo:FireClient(p, "dono", Placar.voto); return end
	if type(alvo) ~= "number" or alvo == p.UserId then return end
	local a = Players:GetPlayerByUserId(alvo)
	local ok, e = true, ""
	if acao == "tira" then if a then a:Kick("The owner took you out for now.") end
	elseif acao == "online" then ok = Placar.semOnline(alvo, extra == true); if a then a:SetAttribute("SemOnline", extra == true); if extra == true and Sala.dentro(a) then Sala.sai(a); certo:FireClient(a, "fora", "The owner blocked you from online play. Practice and Arena still work.") end end
	elseif acao == "total" then ok, e = Placar.bane(alvo, nil, "You are banned from Na Tampa!")
	elseif acao == "semana" then ok, e = Placar.bane(alvo, 7, "You are banned from Na Tampa! for 7 days")
	elseif acao == "perdoa" then ok, e = Placar.perdoa(alvo); Placar.semOnline(alvo, false); if a then a:SetAttribute("SemOnline", false) end end
	certo:FireClient(p, "recado", if ok then "Done." else "Roblox refused: " .. e)
end

local PEDIDOS: { [string]: (Player, ...any) -> () } = {
	prefs = function(p, o) Sala.mudaPrefs(p, o) end,
	entra = function(p) Sala.entra(p) end,
	sai = function(p) Sala.sai(p) end,
	solo = function(p, on) if not Sala.dentro(p) then p:SetAttribute("Onde", if on == true then "solo" else "menu") end end,
	voo = function(p, tipo, v) Sala.voo(p, tipo, v) end,
	levou = function(p, f) Sala.levou(p, f) end,
	escolhe = function(p, papel) Sala.escolhe(p, papel) end,
	golpe = function(p) Sala.golpe(p) end,
	queda = function(p, k, m)
		Sala.fimDoMundo(p, k)
		if Comum.CENTRO[m] then certo:FireClient(p, "cair", Mapa.lugar(m, Random.new())) end
	end,
	lugar = function(p, m, papel)
		if Comum.CENTRO[m] and p:GetAttribute("Onde") == "solo" then certo:FireClient(p, "lugar", if papel == Comum.VIVO then Comum.VIVO else Comum.ZUMBI, Mapa.lugar(m, Random.new())) end
	end,
	cheguei = function(p) Placar.manda(p) end,
	guarda = function(p, d) Placar.prefs(p, d) end,
	voto = function(p, alvo) Sala.pedeVoto(p, alvo) end,
	vota = function(p, v) Sala.vota(p, v) end,
	recorde = function(p, n) if type(n) == "number" and n == n and n >= 0 and n < 1e4 then Placar.recorde(p, math.floor(n)) end end,
	dono = function(p, acao, alvo, extra) acaoDoDono(p, acao, alvo, extra) end,
	donoLe = function(p) if Placar.dono(p) then certo:FireClient(p, "dono", Placar.voto) end end,
	torCria = function(p) Torneio.cria(p) end,
	torEntra = function(p, cod) Torneio.entra(p, cod) end,
	torComeca = function(p) if Sala.torneio then Sala.torneio.comeca(p) end end,
	torJoga = function(p, v) if Sala.torneio then if v == true then Sala.torneio.poe(p) else Sala.torneio.tira(p) end; Sala.estado() end end,
}
certo.OnServerEvent:Connect(function(p, tipo, ...)
	local f = type(tipo) == "string" and PEDIDOS[tipo]
	if f and pode(p) then f(p, ...) end
end)
leve.OnServerEvent:Connect(function(p, tipo, v)
	if not pode(p) then return end
	if tipo == "g" then Sala.bloqueio(p)
	elseif tipo == "c" and type(v) == "number" and v == v then p:SetAttribute("CPS", math.floor(math.clamp(v, 0, 40))) end
end)

-- ---------------------------------------------------------------- mundo
workspace.Gravity = 34 * Comum.S -- a mesma queda do jogo de celular
task.spawn(Placar.leVoto)
RunService.Heartbeat:Connect(function(dt) Sala.passo(dt) end)
local semCorpo: { [Player]: number } = {}
Players.PlayerRemoving:Connect(function(p) semCorpo[p] = nil end)
task.spawn(function() -- o tempo de ida e volta de cada um, para a bola chegar junto com a resposta de quem está longe
	while true do
		task.wait(1.5)
		for _, p in Players:GetPlayers() do
			p:SetAttribute("Ping", math.clamp(p:GetNetworkPing() * 2 + 0.03, 0.02, 0.8))
			-- sem corpo (caiu além do limite do mundo, por exemplo): ganha outro
			local c = p.Character
			if c and c:FindFirstChild("HumanoidRootPart") then semCorpo[p] = nil
			else
				semCorpo[p] = (semCorpo[p] or 0) + 1
				if semCorpo[p] >= 4 then semCorpo[p] = nil; task.spawn(function() pcall(function() p:LoadCharacterAsync() end) end) end
			end
		end
	end
end)
for _, p in Players:GetPlayers() do task.spawn(Torneio.chegou, p) end
Players.PlayerAdded:Connect(function(p) Torneio.chegou(p) end)
passo("ok")

end)

task.wait(4)
for _, k in { "Falha", "Mundo", "Servidor", "Passo", "SemArte" } do print("atributo", k, workspace:GetAttribute(k)) end
print("Rede", game.ReplicatedStorage:FindFirstChild("Rede"), "membros", #game.Players:GetPlayers())
local A = game.ReplicatedStorage:FindFirstChild("Arte"); print("Arte", A and #A:GetDescendants())
local p = A.Gente.selva0.corpo; print("corpo", p.MeshId, p.Size, p.MeshSize, p:FindFirstChildOfClass("SurfaceAppearance").ColorMapContent.Uri, p.HasSkinnedMesh == nil)
local q = A.selva:FindFirstChild("chao_arena00"); print("chao", q.MeshId, q.TextureID, q.Size, q.MeshSize)
local C = game.ReplicatedStorage.Comum; local M = require(C.Movimentos); local L = {}; for i = 1, M.partes do L[i] = require(C["Movimentos_" .. i]) end
local ok, b = pcall(function() return game:GetService("EncodingService"):Base64Decode(buffer.fromstring(table.concat(L))) end); print("movimentos", ok, ok and buffer.len(b) or b, ok and buffer.readi16(b, M.clipes.corre.q))
local ok2, e2 = pcall(function() local g = Instance.new("ColorGradingEffect"); g.TonemapperPreset = Enum.TonemapperPreset.Retro; return g end); print("tom", ok2, e2)
local ok3, e3 = pcall(function() local s = game.ReplicatedStorage.Modelos.Bola_selva:FindFirstChildOfClass("SurfaceAppearance"); s.EmissiveTint = Color3.new(1, 0, 0); s.EmissiveStrength = 4; s.Color = Color3.new(1, 1, 1); return s.EmissiveMaskContent.Uri end); print("brilho", ok3, e3)
for _, m in { "selva", "ruinas" } do for _, q in { { 0, 0 }, { 60, 25 }, { 90, 90 }, { -150, 90 } } do local o = if m == "selva" then 0 else 3200; local h = workspace:Raycast(Vector3.new(o + q[1], 150, q[2]), Vector3.new(0, -400, 0)); print("chão", m, q[1], q[2], h and h.Instance.Name, h and h.Position.Y) end end
local ag = workspace:Raycast(Vector3.new(0, 60, -120), Vector3.new(0, -200, 0)); print("agua", ag and ag.Material, ag and ag.Position.Y)
