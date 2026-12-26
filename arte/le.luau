-- abre cada modelo enviado e escreve o número, o tamanho e o lugar de cada malha
local AS, IS = game:GetService("AssetService"), game:GetService("InsertService")
local function n(v) return string.format("%.4f", v) end
for nome, id in A do
	local ok, m = pcall(function() return AS:LoadAssetAsync(id) end)
	if not ok then
		local e = m
		ok, m = pcall(function() return IS:LoadAsset(id) end)
		if not ok then print("ERRO", nome, id, e, m); continue end
	end
	print("MODELO", nome, id, #m:GetDescendants())
	for _, d in m:GetDescendants() do
		if d:IsA("MeshPart") then
			local b = 0
			for _, q in d:GetDescendants() do if q:IsA("Bone") then b += 1 end end
			local c = { d.CFrame:GetComponents() }
			for i, v in c do c[i] = n(v) end
			print("M", nome, d.Name, d.MeshId, n(d.Size.X), n(d.Size.Y), n(d.Size.Z), b, table.concat(c, ","), d.TextureID, d.DoubleSided)
		elseif d:IsA("Bone") then
			print("O", nome, d.Parent.Name, d.Name, n(d.Position.X), n(d.Position.Y), n(d.Position.Z), n(d.Orientation.X), n(d.Orientation.Y), n(d.Orientation.Z))
		end
	end
	m:Destroy()
end
