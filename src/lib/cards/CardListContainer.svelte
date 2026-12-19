<script>
	let { children } = $props()
</script>

<div class="panel detail-grid grid grid-cols-1 p-3 sm:p-5">
	{@render children()}
</div>
