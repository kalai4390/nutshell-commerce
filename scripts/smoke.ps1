$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$API = 'http://localhost:8000'
function Show($t) { Write-Host "`n=== $t ===" -ForegroundColor Cyan }

Show "1) Catalog"
$prods = Invoke-RestMethod "$API/catalog/products"
$v = $prods[0].variants[0]
Write-Host ("sku={0} variant_id={1} price={2}" -f $prods[0].sku, $v.id, $v.price_inr)

Show "2) Register guest customer"
$email = "buyer{0}@example.com" -f (Get-Random)
$reg = Invoke-RestMethod -Method POST "$API/auth/register" -ContentType 'application/json' -Body (@{email = $email; password = 'StrongPass123'; name = 'Test Buyer'; phone = '+919999999999' } | ConvertTo-Json)
$token = $reg.access_token
Write-Host ("registered {0}" -f $email)

Show "3) Add to cart (authed)"
$h = @{ Authorization = "Bearer $token" }
$cart = Invoke-RestMethod -Method POST "$API/cart/items" -Headers $h -ContentType 'application/json' -Body (@{variant_id = $v.id; qty = 2 } | ConvertTo-Json)
Write-Host ("subtotal={0} total={1}" -f $cart.subtotal_inr, $cart.total_inr)

Show "4) Checkout"
$addr = @{ full_name = 'Test Buyer'; phone = '+919999999999'; line1 = '1 Cashew St'; city = 'Mangaluru'; state = 'KA'; pincode = '575001' }
$co = Invoke-RestMethod -Method POST "$API/checkout" -Headers $h -ContentType 'application/json' -Body (@{address = $addr } | ConvertTo-Json -Depth 5)
Write-Host ("order_id={0} pi={1}" -f $co.order_id, $co.stripe_payment_intent_id)

Show "5) Simulate paid"
$paid = Invoke-RestMethod -Method POST "$API/dev/simulate-paid" -ContentType 'application/json' -Body (@{payment_intent_id = $co.stripe_payment_intent_id } | ConvertTo-Json)
Write-Host ("order status after pay: {0}" -f $paid.status)

Show "6) Fetch order by guest token"
Start-Sleep -Seconds 5
$ord = Invoke-RestMethod "$API/orders/guest/$($co.order_token)"
Write-Host ("order status={0} items={1}" -f $ord.status, $ord.items.Count)
if ($ord.shipment) { Write-Host ("shipment awb={0} status={1}" -f $ord.shipment.awb, $ord.shipment.current_status) } else { Write-Host "no shipment yet" }

Show "7) Customer order list (authed)"
$myorders = Invoke-RestMethod "$API/orders" -Headers $h
Write-Host ("my orders count = {0}" -f $myorders.Count)

Show "8) Farmer login"
$f = Invoke-RestMethod -Method POST "$API/auth/login" -ContentType 'application/json' -Body (@{email = 'farmer@cashew.example'; password = 'changeme123' } | ConvertTo-Json)
$fh = @{ Authorization = "Bearer $($f.access_token)" }
Write-Host "farmer authenticated"

Show "9) Farmer orders + inventory"
$forders = Invoke-RestMethod "$API/farmer/orders" -Headers $fh
$inv = Invoke-RestMethod "$API/farmer/inventory" -Headers $fh
Write-Host ("farmer sees {0} orders, {1} variants" -f $forders.Count, $inv.Count)

Show "10) Role separation: customer hitting farmer endpoint should 403"
try { Invoke-RestMethod "$API/farmer/orders" -Headers $h | Out-Null; Write-Host "UNEXPECTED 200" -ForegroundColor Red }
catch { Write-Host ("expected denial: {0}" -f $_.Exception.Response.StatusCode.value__) }

Show "DONE"
