<script lang="ts">
 import {Accordion} from '@skeletonlabs/skeleton';
 import type {Snippet} from 'svelte';
 let {children}:{children:Snippet}=$props();
</script>
<Accordion class="w-full min-w-0">
 {@render children()}
</Accordion>
