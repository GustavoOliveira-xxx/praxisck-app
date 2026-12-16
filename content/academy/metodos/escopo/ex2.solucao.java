import java.util.Scanner;

public class Main {
    static int dobrar(int x) {
        return x * 2;                 // devolve em vez de mudar a cópia
    }

    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        n = dobrar(n);                    // guarda o que voltou
        System.out.println("Dobro: " + n);
    }
}
